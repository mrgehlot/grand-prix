// Grand Prix as a Windows app: starts the game's own server out of sight, shows the game in its own window (Edge, or Chrome), and stops everything when that window closes.
// Built with the C# compiler that is part of Windows, so it only uses what that one knows.
using System; using System.Diagnostics; using System.IO; using System.Net; using System.Threading; using System.Windows.Forms; using Microsoft.Win32; using System.Reflection;
[assembly: AssemblyTitle("Grand Prix")]
[assembly: AssemblyProduct("Grand Prix")]
[assembly: AssemblyCopyright("Unofficial fan project, not connected to Formula 1 or the teams.")]
static class GrandPrix {
  static readonly string Here = AppDomain.CurrentDomain.BaseDirectory, Keep = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Grand Prix");
  static readonly bool Quiet = Environment.GetEnvironmentVariable("GP_QUIET") != null; // used by the automatic test: no questions

  [STAThread] static void Main() {
    Application.EnableVisualStyles(); bool first; var one = new Mutex(true, "io.github.mrgehlot.grand-prix", out first);
    if (!first) { Tell("Grand Prix is already open."); return; }
    Directory.CreateDirectory(Keep); Process game = null; int port = 0;
    try {
      int from; if (!int.TryParse(Environment.GetEnvironmentVariable("PORT"), out from)) from = 5200;
      for (int p = from; p < from + 10 && port == 0; p++) { game = Start(p); if (game != null) port = p; }
      if (port == 0) { Tell("The game could not start. Unzip the whole folder first, then open Grand Prix again."); return; }
      if (!Quiet) Shortcut(); else if (Environment.GetEnvironmentVariable("GP_LINK") != null) Link();
      var url = "http://localhost:" + port + "/"; var started = DateTime.Now; var window = Window(url);
      if (window != null) { window.WaitForExit(); if ((DateTime.Now - started).TotalSeconds > 4) return; }
      // no Edge or Chrome of its own to watch: use the normal browser, and this small window to stop the game
      Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); if (Quiet) { game.WaitForExit(); return; }
      MessageBox.Show("Grand Prix is open in your browser.\n\nChoose OK when you have finished playing. That stops the game.", "Grand Prix");
    } finally { if (game != null && !game.HasExited) { try { game.Kill(); } catch (InvalidOperationException) { } } GC.KeepAlive(one); }
  }
  static void Tell(string s) { if (Quiet) Console.Error.WriteLine(s); else MessageBox.Show(s, "Grand Prix"); }

  /// The server answers on this port, or null when something else has it. It stops by itself when this program goes away, because its input closes.
  static Process Start(int port) {
    var i = new ProcessStartInfo(Path.Combine(Here, "runtime", "node.exe"), "server\\server.mjs") { WorkingDirectory = Here, UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true };
    i.EnvironmentVariables["PORT"] = port.ToString(); i.EnvironmentVariables["GP_APP"] = "1"; Process p;
    try { p = Process.Start(i); } catch (System.ComponentModel.Win32Exception) { return null; }
    for (int n = 0; n < 100; n++) {
      if (p.WaitForExit(200)) return null;
      try { var q = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + port + "/address"); q.Proxy = null; q.Timeout = 1000; using (q.GetResponse()) { if (!p.WaitForExit(300)) return p; return null; } } catch (WebException) { }
    }
    p.Kill(); return null;
  }

  static Process Window(string url) {
    foreach (var name in new[] { "msedge.exe", "chrome.exe" }) foreach (var root in new[] { Registry.LocalMachine, Registry.CurrentUser }) using (var k = root.OpenSubKey("SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\" + name)) {
      var exe = k == null ? null : k.GetValue(null) as string; if (exe == null || !File.Exists(exe = exe.Trim('"'))) continue;
      return Process.Start(new ProcessStartInfo(exe, "--app=" + url + " --user-data-dir=\"" + Path.Combine(Keep, "Window") + "\" --no-first-run --no-default-browser-check --start-maximized --autoplay-policy=no-user-gesture-required --disable-features=Translate --disable-background-mode --force_high_performance_gpu --force-high-performance-gpu --ignore-gpu-blocklist --enable-gpu-rasterization --disable-backgrounding-occluded-windows") { UseShellExecute = false });
    }
    return null;
  }

  /// Asked once per place the folder is in.
  static void Shortcut() {
    var mark = Path.Combine(Keep, "asked.txt"); if (File.Exists(mark) && File.ReadAllText(mark) == Here) return; File.WriteAllText(mark, Here);
    if (MessageBox.Show("Put a Grand Prix icon on your desktop?", "Grand Prix", MessageBoxButtons.YesNo) != DialogResult.Yes) return; Link();
  }
  static void Link() {
    try {
      dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")); var l = shell.CreateShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Grand Prix.lnk"));
      l.TargetPath = Path.Combine(Here, "Grand Prix.exe"); l.WorkingDirectory = Here; l.Save();
    } catch (Exception) { Tell("The icon could not be made. You can still open Grand Prix from its folder."); }
  }
}
