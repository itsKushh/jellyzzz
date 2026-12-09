using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

namespace Jellyzzz;

public sealed class Plugin : BasePlugin
{
    public Plugin()
    {
        var assembly = typeof(Plugin).Assembly;
        SetAttributes(assembly.Location, Path.GetDirectoryName(assembly.Location)!, assembly.GetName().Version!);
    }

    public override string Name => "Jellyzzz";
    public override Guid Id => Guid.Parse("25870455-25ca-462e-96db-6634032de27a");
    public override string Description => "Minuteur de sommeil pour le lecteur vidéo Jellyfin Web.";
}

public sealed class Registration : IPluginServiceRegistrator
{
    public void RegisterServices(IServiceCollection services, IServerApplicationHost host) =>
        services.AddSingleton<IStartupFilter, WebClientFilter>();
}

[ApiController]
public sealed class SleepScriptController : ControllerBase
{
    [HttpGet("Jellyzzz/sleep.css")]
    public IActionResult Styles() => File(
        typeof(Plugin).Assembly.GetManifestResourceStream("Jellyzzz.sleep.css")!,
        "text/css; charset=utf-8");

    [HttpGet("Jellyzzz/sleep.js")]
    public IActionResult Script() => File(
        typeof(Plugin).Assembly.GetManifestResourceStream("Jellyzzz.sleep.js")!,
        "text/javascript; charset=utf-8");
}

// Decorate only successful responses from Jellyfin's own web host. This also works
// with read-only installations and leaves the original files intact on uninstall.
public sealed class WebClientFilter : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(async (context, downstream) =>
        {
            var request = context.Request;
            var path = request.Path.Value ?? "";
            bool config = path.EndsWith("/web/config.json", StringComparison.OrdinalIgnoreCase);
            bool index = path.EndsWith("/web/index.html", StringComparison.OrdinalIgnoreCase)
                || path.EndsWith("/web/", StringComparison.OrdinalIgnoreCase);
            if ((!index && !config) || !HttpMethods.IsGet(request.Method))
            {
                await downstream();
                return;
            }

            // Obtain the complete uncompressed representation, even on a reload.
            foreach (var header in new[] { "Accept-Encoding", "If-None-Match", "If-Modified-Since", "Range" })
                request.Headers.Remove(header);

            var response = context.Response;
            var original = response.Body;
            using var buffer = new MemoryStream();
            response.Body = buffer;
            try
            {
                await downstream();
            }
            finally
            {
                response.Body = original;
            }

            buffer.Position = 0;
            if (response.StatusCode == 200 && (config
                ? response.ContentType?.StartsWith("application/json") == true
                : response.ContentType?.StartsWith("text/html") == true))
            {
                using var reader = new StreamReader(buffer, Encoding.UTF8, leaveOpen: true);
                var content = await reader.ReadToEndAsync();
                if (config)
                {
                    if (JsonNode.Parse(content) is JsonObject settings && settings["plugins"] is JsonArray plugins)
                    {
                        if (!plugins.Any(node => node?.ToString() == "JellyzzzSleep"))
                            plugins.Add("JellyzzzSleep");
                        content = settings.ToJsonString();
                    }
                }
                else
                {
                    int head = content.IndexOf("<head>", StringComparison.OrdinalIgnoreCase);
                    if (head >= 0)
                        content = content.Insert(head + 6, "<script src=\"../Jellyzzz/sleep.js?v=1.1.0\"></script>");
                }

                var bytes = Encoding.UTF8.GetBytes(content);
                response.Headers.Remove("ETag");
                response.Headers.Remove("Last-Modified");
                response.Headers.CacheControl = "no-store";
                response.ContentLength = bytes.Length;
                await original.WriteAsync(bytes, context.RequestAborted);
                return;
            }

            await buffer.CopyToAsync(original, context.RequestAborted);
        });
        next(app);
    };
}
