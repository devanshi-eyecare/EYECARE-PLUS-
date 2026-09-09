
$port = 8080
$root = (Get-Location).Path

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Prefixes.Add("http://127.0.0.1:$port/")
try { $listener.Prefixes.Add("http://192.168.0.110:$port/") } catch {}

try {
    $listener.Start()
    Write-Output "HTTP server started on http://localhost:$port/"
} catch {
    Write-Error "Failed to start HttpListener: $_"
    exit 1
}

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".htm"  = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".png"  = "image/png"
    ".webp" = "image/webp"
    ".gif"  = "image/gif"
    ".svg"  = "image/svg+xml"
    ".ico"  = "image/x-icon"
    ".mp4"  = "video/mp4"
}

function Process-Request ($context) {
    $req = $context.Request
    $res = $context.Response

    try {
        $rawPath = $req.Url.LocalPath.TrimStart('/')
        $relPath = [System.Uri]::UnescapeDataString($rawPath)

        if ([string]::IsNullOrEmpty($relPath)) {
            $relPath = "index.html"
        }

        $fullPath = [System.IO.Path]::Combine($root, $relPath.Replace('/', [System.IO.Path]::DirectorySeparatorChar))

        if ([System.IO.Directory]::Exists($fullPath)) {
            $indexPath = [System.IO.Path]::Combine($fullPath, "index.html")
            if ([System.IO.File]::Exists($indexPath)) {
                $fullPath = $indexPath
            }
        } elseif (-not [System.IO.File]::Exists($fullPath) -and [System.IO.File]::Exists("$fullPath.html")) {
            $fullPath = "$fullPath.html"
        }

        if ([System.IO.File]::Exists($fullPath)) {
            $ext = [System.IO.Path]::GetExtension($fullPath).ToLower()
            if ($mimeTypes.ContainsKey($ext)) {
                $res.ContentType = $mimeTypes[$ext]
            } else {
                $res.ContentType = "application/octet-stream"
            }

            $res.Headers.Add("Access-Control-Allow-Origin", "*")

            if ($ext -in @(".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".css", ".js")) {
                $res.Headers.Add("Cache-Control", "public, max-age=86400")
            } else {
                $res.Headers.Add("Cache-Control", "no-cache")
            }

            $res.KeepAlive = $false
            $bytes = [System.IO.File]::ReadAllBytes($fullPath)
            $res.ContentLength64 = $bytes.Length
            if ($req.HttpMethod -ne "HEAD") {
                $res.OutputStream.Write($bytes, 0, $bytes.Length)
            }
        } else {
            $res.StatusCode = 404
            $msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
            $res.ContentLength64 = $msg.Length
            $res.OutputStream.Write($msg, 0, $msg.Length)
        }
    } catch {
        try { $res.StatusCode = 500 } catch {}
    } finally {
        try { $res.Close() } catch {}
    }
}

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        Process-Request $context
    }
} finally {
    $listener.Stop()
    $listener.Close()
}



