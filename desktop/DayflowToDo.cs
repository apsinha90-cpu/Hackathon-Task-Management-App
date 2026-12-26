using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

namespace DayflowToDo
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            string appDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "DayflowToDo"
            );
            string profileDir = Path.Combine(appDir, "profile");
            string htmlPath = Path.Combine(appDir, "app.html");

            try
            {
                Directory.CreateDirectory(appDir);
                Directory.CreateDirectory(profileDir);

                // Extract the embedded HTML app so the .exe is fully standalone.
                using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("todo-app-preview.html"))
                {
                    if (stream == null)
                    {
                        MessageBox.Show(
                            "Could not load the embedded Dayflow To Do app resource.",
                            "Dayflow To Do",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Error
                        );
                        return;
                    }
                    using (FileStream fs = new FileStream(htmlPath, FileMode.Create, FileAccess.Write))
                    {
                        stream.CopyTo(fs);
                    }
                }

                string fileUrl = new Uri(htmlPath).AbsoluteUri;
                string edgePath = FindExecutable(new[]
                {
                    @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                    @"C:\Program Files\Microsoft\Edge\Application\msedge.exe"
                });
                string chromePath = FindExecutable(new[]
                {
                    @"C:\Program Files\Google\Chrome\Application\chrome.exe",
                    @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
                });

                string browser = edgePath ?? chromePath;
                if (browser != null)
                {
                    ProcessStartInfo psi = new ProcessStartInfo
                    {
                        FileName = browser,
                        Arguments = string.Format(
                            "--app=\"{0}\" --user-data-dir=\"{1}\" --window-size=1280,820 --no-first-run --disable-sync",
                            fileUrl,
                            profileDir
                        ),
                        UseShellExecute = false
                    };
                    Process.Start(psi);
                }
                else
                {
                    // Fallback to system default handler if neither Edge nor Chrome is installed.
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = htmlPath,
                        UseShellExecute = true
                    });
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Unable to launch Dayflow To Do:\n" + ex.Message,
                    "Dayflow To Do",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private static string FindExecutable(string[] candidates)
        {
            foreach (string path in candidates)
            {
                if (File.Exists(path)) return path;
            }
            return null;
        }
    }
}
