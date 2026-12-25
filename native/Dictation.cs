using System;
using System.Globalization;
using System.Speech.Recognition;
using System.Text;
using System.Threading;

internal static class Dictation {
    internal static void Run(string locale) {
        Environment.ExitCode = 2;
        try {
            RecognizerInfo match = null;
            CultureInfo culture = CultureInfo.GetCultureInfo(locale);
            foreach (RecognizerInfo info in SpeechRecognitionEngine.InstalledRecognizers()) {
                if (info.Culture.Name == culture.Name) { match = info; break; }
                if (match == null && info.Culture.TwoLetterISOLanguageName == culture.TwoLetterISOLanguageName)
                    match = info;
            }
            if (match == null) return;
            using (SpeechRecognitionEngine engine = new SpeechRecognitionEngine(match))
            using (ManualResetEvent complete = new ManualResetEvent(false)) {
                StringBuilder words = new StringBuilder();
                engine.LoadGrammar(new DictationGrammar());
                engine.SpeechRecognized += delegate(object sender, SpeechRecognizedEventArgs e) {
                    lock (words) {
                        if (words.Length > 0 && culture.TwoLetterISOLanguageName != "zh" &&
                            culture.TwoLetterISOLanguageName != "ja") words.Append(" ");
                        words.Append(e.Result.Text);
                    }
                };
                engine.RecognizeCompleted += delegate { complete.Set(); };
                engine.SetInputToDefaultAudioDevice();
                engine.RecognizeAsync(RecognizeMode.Multiple);
                if (Console.ReadLine() != "stop") { engine.RecognizeAsyncCancel(); return; }
                engine.RecognizeAsyncStop();
                if (!complete.WaitOne(3000)) return;
                Console.OutputEncoding = new UTF8Encoding(false);
                lock (words) Console.Write(words.ToString());
                Environment.ExitCode = 0;
            }
        } catch (Exception) { Environment.ExitCode = 2; }
    }
}
