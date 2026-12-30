using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Courier")]
[assembly: AssemblyProduct("Courier")]
[assembly: AssemblyCompany("Hubert Rybak")]

[DataContract]
internal sealed class Release
{
    internal const string Latest = "https://api.github.com/repos/Hubert-Rybak/wcf-courier/releases/latest";
    internal const string Downloads = "https://github.com/Hubert-Rybak/wcf-courier/releases/download/";
    internal const string Installer = "Courier-Setup-x64.exe";

    [DataMember(IsRequired = true)] public bool draft;
    [DataMember(IsRequired = true)] public bool prerelease;
    [DataMember(IsRequired = true)] public string tag_name;
    [DataMember(IsRequired = true)] public Asset[] assets;

    [DataContract]
    internal sealed class Asset
    {
        [DataMember] public string name;
        [DataMember] public string state;
        [DataMember] public string browser_download_url;
        [DataMember] public string digest;
        [DataMember] public long size;

        internal void Verify(Stream file)
        {
            file.Position = 0;
            using (var sha = SHA256.Create())
            {
                var hash = BitConverter.ToString(sha.ComputeHash(file)).Replace("-", "").ToLowerInvariant();
                if (file.Length != size || "sha256:" + hash != digest)
                    throw new InvalidDataException("The update checksum did not match GitHub's release record.");
            }
        }
    }

    internal static Release Parse(Stream stream)
    {
        return (Release)new DataContractJsonSerializer(typeof(Release)).ReadObject(stream);
    }

    internal Asset NewerThan(Version current)
    {
        if (draft || prerelease) return null;
        if (!Regex.IsMatch(tag_name ?? "", @"\Av(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\z"))
            throw new InvalidDataException("Unexpected release tag.");
        if (new Version(tag_name.Substring(1)) <= current) return null;

        var asset = Array.Find(assets, a => a != null && a.name == Installer);
        if (asset == null || asset.state != "uploaded" || asset.size <= 0 || asset.size > 128 * 1024 * 1024 ||
            asset.browser_download_url != Downloads + tag_name + "/" + Installer ||
            !Regex.IsMatch(asset.digest ?? "", @"\Asha256:[a-f0-9]{64}\z"))
            throw new InvalidDataException("The verified Windows installer is not available yet.");
        return asset;
    }
}

internal static class Launcher
{
    private const string Settings = @"HKEY_CURRENT_USER\Software\Hubert-Rybak\Courier";
    private static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    private static readonly string Native = Path.Combine(Root, "courier-native.exe");
    private static readonly Version Current = Assembly.GetExecutingAssembly().GetName().Version;

    internal static bool IsAssetHost(Uri uri)
    {
        return uri.IsAbsoluteUri && uri.Scheme == "https" && uri.IsDefaultPort && uri.UserInfo == "" &&
            (uri.Host == "release-assets.githubusercontent.com" || uri.Host == "objects.githubusercontent.com");
    }

    // Only the pinned GitHub download URL may redirect, once, to GitHub's asset storage.
    private static void Fetch(string url, Stream target, long limit, bool asset = false)
    {
        var request = (HttpWebRequest)WebRequest.Create(url);
        request.UserAgent = "Courier/" + Current.ToString(3);
        request.AllowAutoRedirect = false;
        request.Timeout = request.ReadWriteTimeout = asset ? 30000 : 10000;
        using (var response = (HttpWebResponse)request.GetResponse())
        {
            if (asset && response.StatusCode == HttpStatusCode.Found)
            {
                var next = new Uri(response.Headers["Location"], UriKind.Absolute);
                if (!IsAssetHost(next)) throw new InvalidDataException("Unexpected download location.");
                Fetch(next.AbsoluteUri, target, limit);
                return;
            }
            if (response.StatusCode != HttpStatusCode.OK || response.ContentLength > limit)
                throw new InvalidDataException("Unexpected GitHub response.");
            using (var input = response.GetResponseStream())
            {
                var buffer = new byte[65536];
                int count;
                while ((count = input.Read(buffer, 0, buffer.Length)) > 0)
                {
                    if (target.Length + count > limit) throw new InvalidDataException("Download too large.");
                    target.Write(buffer, 0, count);
                }
            }
        }
    }

    private static void Check(bool manual)
    {
        var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Courier", "Updates");
        var path = Path.Combine(folder, Release.Installer);
        bool accepted = false;
        try
        {
            // Remove the previous installer only when a new check owns the update lock.
            if (File.Exists(path)) File.Delete(path);
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
            Release release;
            using (var json = new MemoryStream())
            {
                Fetch(Release.Latest, json, 2 * 1024 * 1024);
                json.Position = 0;
                release = Release.Parse(json);
            }
            var asset = release.NewerThan(Current);
            if (asset == null)
            {
                if (manual) MessageBox.Show("Courier " + Current.ToString(3) + " is up to date.", "Courier");
                return;
            }
            accepted = MessageBox.Show(
                "Download Courier " + release.tag_name + " and install it automatically when Courier closes?\n\n" +
                "This installer is unsigned. Courier will verify its SHA-256 checksum against the " +
                "Hubert-Rybak/wcf-courier release on GitHub before installation.",
                "Courier update", MessageBoxButtons.YesNo, MessageBoxIcon.Question,
                MessageBoxDefaultButton.Button2) == DialogResult.Yes;
            if (!accepted) return;

            Directory.CreateDirectory(folder);
            using (var output = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                Fetch(asset.browser_download_url, output, asset.size, true);

            // The user may keep working indefinitely. Verify immediately before launch,
            // holding a read lock so the checked file cannot be replaced in between.
            WaitForClients();
            using (var file = File.OpenRead(path))
            {
                asset.Verify(file);
                Process.Start(new ProcessStartInfo(path, "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /NOCLOSEAPPLICATIONS")
                {
                    UseShellExecute = false, WorkingDirectory = folder
                });
            }
        }
        catch (Exception error)
        {
            if (manual || accepted)
                MessageBox.Show("Could not update Courier. " + error.Message, "Courier", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    private static void WaitForClients()
    {
        // A second window can be opened while the first one is still running.
        bool waited;
        do
        {
            waited = false;
            foreach (var process in Process.GetProcessesByName("courier-native"))
            {
                using (process)
                {
                    try
                    {
                        if (!String.Equals(process.MainModule.FileName, Native, StringComparison.OrdinalIgnoreCase))
                            continue;
                        process.WaitForExit();
                        waited = true;
                    }
                    catch (InvalidOperationException) { } // Exited before inspection.
                }
            }
        } while (waited);
    }

    internal static ProcessStartInfo StartInfo()
    {
        return new ProcessStartInfo(Native) { WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true };
    }

    [STAThread]
    public static int Main(string[] args)
    {
        bool manual = args.Length == 1 && args[0] == "--check-updates";
        bool settings = args.Length == 1 && args[0] == "--update-settings";
        if (!manual && !settings)
        {
            try { Process.Start(StartInfo()).Dispose(); }
            catch (Exception error)
            {
                MessageBox.Show("Could not start Courier. " + error.Message, "Courier", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
        }

        bool enabled = !Object.Equals(Registry.GetValue(Settings, "AutomaticUpdates", 1), 0);
        if (settings)
        {
            var choice = MessageBox.Show("Check GitHub for updates each time Courier starts?\n\n" +
                "Automatic checks are currently " + (enabled ? "on." : "off.") +
                " You will be asked before any download or installation.",
                "Courier updates", MessageBoxButtons.YesNoCancel, MessageBoxIcon.Question,
                enabled ? MessageBoxDefaultButton.Button1 : MessageBoxDefaultButton.Button2);
            if (choice != DialogResult.Cancel)
                Registry.SetValue(Settings, "AutomaticUpdates", choice == DialogResult.Yes ? 1 : 0);
            return 0;
        }
        if (!manual && !enabled) return 0;
        bool first;
        using (var check = new Mutex(true, @"Local\HubertRybak.Courier.Updater", out first))
        {
            if (first)
            {
                try { Check(manual); }
                finally { check.ReleaseMutex(); }
            }
            else if (manual) MessageBox.Show("An update check or installation is already pending.", "Courier");
        }
        return 0;
    }
}
