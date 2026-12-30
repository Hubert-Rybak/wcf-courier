using System;
using System.IO;
using System.Text;

internal static class Tests
{
    private const string Digest = "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    private const string ReleaseJson =
        "{\"draft\":false,\"prerelease\":false,\"tag_name\":\"v1.10.0\",\"assets\":[" +
        "{\"name\":\"other.zip\"}," +
        "{\"name\":\"Courier-Setup-x64.exe\",\"size\":3,\"state\":\"uploaded\",\"digest\":\"" + Digest +
        "\",\"browser_download_url\":\"https://github.com/Hubert-Rybak/wcf-courier/releases/download/v1.10.0/Courier-Setup-x64.exe\"}]}";

    private static MemoryStream Bytes(string text) { return new MemoryStream(Encoding.UTF8.GetBytes(text)); }
    private static Release.Asset Candidate(string json)
    {
        return Release.Parse(Bytes(json)).NewerThan(new Version(1, 9, 0, 0));
    }

    private static void Assert(bool value)
    {
        if (!value) throw new Exception("Unexpected updater or launcher behavior.");
    }

    private static void Reject(Action action)
    {
        try { action(); }
        catch (InvalidDataException) { return; }
        throw new Exception("Unsafe update was accepted.");
    }

    public static void Main()
    {
        if (AppDomain.CurrentDomain.FriendlyName == "courier-native.exe")
        {
            File.WriteAllText("started.txt", Environment.CurrentDirectory);
            return;
        }
        var info = Launcher.StartInfo();
        Assert(!info.UseShellExecute && info.CreateNoWindow);
        Assert(info.FileName == Path.Combine(info.WorkingDirectory, "courier-native.exe"));
        Assert(Path.IsPathRooted(info.WorkingDirectory));
        var update = Candidate(ReleaseJson);
        update.Verify(Bytes("abc"));
        Reject(() => update.Verify(Bytes("abd")));
        Reject(() => update.Verify(Bytes("abcd")));
        Assert(Candidate(ReleaseJson.Replace("v1.10.0", "v1.8.9")) == null);
        Assert(Candidate(ReleaseJson.Replace("v1.10.0", "v1.9.0")) == null);
        Assert(Candidate(ReleaseJson.Replace("\"draft\":false", "\"draft\":true")) == null);
        Assert(Candidate(ReleaseJson.Replace("\"prerelease\":false", "\"prerelease\":true")) == null);
        Reject(() => Candidate(ReleaseJson.Replace("v1.10.0", "v1.10.0-beta")));
        Reject(() => Candidate(ReleaseJson.Replace("github.com", "example.org")));
        Reject(() => Candidate(ReleaseJson.Replace("Courier-Setup-x64.exe", "wrong.exe")));
        Reject(() => Candidate(ReleaseJson.Replace("uploaded", "starter")));
        Reject(() => Candidate(ReleaseJson.Replace(Digest, "")));
        Reject(() => Candidate(ReleaseJson.Replace("\"size\":3", "\"size\":999999999")));
        Assert(Launcher.IsAssetHost(new Uri("https://release-assets.githubusercontent.com/download")));
        Assert(!Launcher.IsAssetHost(new Uri("http://release-assets.githubusercontent.com/download")));
        Assert(!Launcher.IsAssetHost(new Uri("https://release-assets.githubusercontent.com.example.org/download")));
        Console.WriteLine("Passed launcher, stable release, redirect and checksum tests.");
    }
}
