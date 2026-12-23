// Hover cards for links to other sites, and for the terms the writing links to. Each card has an
// English and a German text; the page reads the one for its language. Keys are the link's origin and
// path, so "https://hackclub.com" is keyed as "https://hackclub.com/".

export type Card = { title: string; text: string; image?: string };
type Entry = { en: Card; de: Card };

export const outside: Record<string, Entry> = {
  "https://en.wikipedia.org/wiki/Vibe_coding": {
    en: { title: "Vibe coding", text: "An informal term for building software by directing an AI to generate code. It often implies relying on the result without closely examining the implementation; people use the term differently." },
    de: { title: "Vibe Coding", text: "Ein Begriff für Softwareentwicklung, bei der man KI Code schreiben lässt. Oft meint er, dass man das Ergebnis übernimmt, ohne die Umsetzung genau zu prüfen; der Begriff wird unterschiedlich verwendet." },
  },
  "https://en.wikipedia.org/wiki/Integrated_development_environment": {
    en: { title: "IDE", text: "An integrated development environment: an editor with tools to navigate, run and debug a codebase. Jeremy works in an IDE so he can inspect and edit the project files directly." },
    de: { title: "IDE", text: "Eine integrierte Entwicklungsumgebung: ein Editor mit Werkzeugen zum Navigieren, Ausführen und Debuggen von Code. Jeremy kann dort die Projektdateien direkt ansehen und bearbeiten." },
  },
  "https://docs.github.com/en/actions": {
    en: { title: "GitHub Actions", text: "GitHub's automation system for running workflows such as tests, builds and deployments whenever code is pushed or another event occurs." },
    de: { title: "GitHub Actions", text: "GitHubs Automatisierungssystem für Abläufe wie Tests, Builds und Deployments, die bei einem Push oder anderen Ereignissen starten." },
  },
  "https://github.com/jeremy341/egg": {
    en: { title: "Egg", text: "An independent deployment dashboard Jeremy is developing for Hack Club Nest. It connects GitHub projects to Nest containers and manages deployments, logs and rollbacks." },
    de: { title: "Egg", text: "Ein unabhängiges Deployment-Dashboard, das Jeremy für Hack Club Nest entwickelt. Es verbindet GitHub-Projekte mit Nest-Containern und verwaltet Deployments, Logs und Rollbacks." },
  },
  "https://huggingface.co/": {
    en: { title: "Hugging Face", text: "A website where people share machine learning models, datasets and demos. Each model page counts how often its files are requested, not how many people use the model.", image: "/previews/huggingface.webp" },
    de: { title: "Hugging Face", text: "Eine Website, auf der Menschen Modelle für maschinelles Lernen, Datensätze und Demos teilen. Jede Modellseite zählt, wie oft ihre Dateien angefragt werden, nicht wie viele Menschen das Modell nutzen.", image: "/previews/huggingface.webp" },
  },
  "https://huggingface.co/docs/hub/models-download-stats": {
    en: { title: "config.json", text: "The main setup file of a model. Hugging Face counts requests to it as downloads, so one person loading a model can count more than once.", image: "/previews/terms/hfdocs.webp" },
    de: { title: "config.json", text: "Die wichtigste Einstellungsdatei eines Modells. Hugging Face zählt Abrufe dieser Datei als Downloads. Dieselbe Person kann also mehrmals im Zähler auftauchen.", image: "/previews/terms/hfdocs.webp" },
  },
  "https://en.wikipedia.org/wiki/Overfitting": {
    en: { title: "Benchmaxxed", text: "A model tuned so hard for one test that it scores well there but does worse in real use. The term comes from benchmark plus maxxing, and Wikipedia calls the general idea overfitting.", image: "/previews/terms/overfitting.webp" },
    de: { title: "Benchmaxxed", text: "Ein Modell, das für einen Test so stark optimiert wurde, dass es dort gut abschneidet, im echten Einsatz aber schlechter ist. Der Begriff kommt von benchmark und maxxing; Wikipedia nennt die allgemeine Idee Overfitting.", image: "/previews/terms/overfitting.webp" },
  },
  "https://poorup.tech/": {
    en: { title: "Poorup live demo", text: "The real-time multiplayer property game, playable in the browser without an account.", image: "/previews/poorup-demo.webp" },
    de: { title: "Poorup Live-Demo", text: "Das Echtzeit-Multiplayer-Brettspiel, im Browser spielbar, ohne Konto.", image: "/previews/poorup-demo.webp" },
  },
  "https://github.com/jeremy341/Poorup": {
    en: { title: "Poorup source", text: "The source code for Poorup, the real-time multiplayer property game.", image: "/previews/terms/repo-poorup.webp" },
    de: { title: "Poorup Quellcode", text: "Der Quellcode von Poorup, dem Echtzeit-Multiplayer-Brettspiel.", image: "/previews/terms/repo-poorup.webp" },
  },
  "https://github.com/jeremy341/MIRA-AI": {
    en: { title: "MIRA source", text: "The source code for MIRA, a camera-based detector for five waste classes.", image: "/previews/terms/repo-mira.webp" },
    de: { title: "MIRA Quellcode", text: "Der Quellcode von MIRA, einem kamerabasierten Modell für fünf Abfallklassen.", image: "/previews/terms/repo-mira.webp" },
  },
  "https://huggingface.co/Jeremy341/MIRA-AI": {
    en: { title: "MIRA model files", text: "The MIRA models on Hugging Face. The download counter counts fetches, not people.", image: "/previews/terms/mira-hf.webp" },
    de: { title: "MIRA-Modelldateien", text: "Die MIRA-Modelle auf Hugging Face. Der Download-Zähler zählt Abrufe, nicht Personen.", image: "/previews/terms/mira-hf.webp" },
  },
  "https://huggingface.co/Jeremy341": {
    en: { title: "Hugging Face profile", text: "Jeremy's Hugging Face profile, with the MIRA models." },
    de: { title: "Hugging-Face-Profil", text: "Jeremys Hugging-Face-Profil mit den MIRA-Modellen." },
  },
  "https://pypi.org/": {
    en: { title: "PyPI", text: "The Python Package Index, where Python libraries are published so others can install them.", image: "/previews/terms/pypi.webp" },
    de: { title: "PyPI", text: "Der Python Package Index, auf dem Python-Bibliotheken veröffentlicht werden, damit andere sie installieren können.", image: "/previews/terms/pypi.webp" },
  },
  "https://pypi.org/project/mira-ai/": {
    en: { title: "mira-ai on PyPI", text: "The mira-ai Python package, which bundles the MIRA models." },
    de: { title: "mira-ai auf PyPI", text: "Das Python-Paket mira-ai, das die MIRA-Modelle enthält." },
  },
  "https://mira-vision.vercel.app/": {
    en: { title: "MIRA website", text: "The MIRA project website.", image: "/previews/mira-site.webp" },
    de: { title: "MIRA-Website", text: "Die Projektwebsite von MIRA.", image: "/previews/mira-site.webp" },
  },
  "https://github.com/jeremy341/abi-vault": {
    en: { title: "AbiVault source", text: "The source code for AbiVault, a shared money workspace for school committees.", image: "/previews/terms/repo-abivault.webp" },
    de: { title: "AbiVault Quellcode", text: "Der Quellcode von AbiVault, einem Finanz-Dashboard für Abikomitees.", image: "/previews/terms/repo-abivault.webp" },
  },
  "https://abi-vault-demo.vercel.app/": {
    en: { title: "AbiVault demo", text: "A live demo of AbiVault with sample data. It isn't meant for real financial data.", image: "/previews/abivault-dashboard-1920.webp" },
    de: { title: "AbiVault-Demo", text: "Eine Live-Demo von AbiVault mit Beispieldaten. Sie ist nicht für echte Finanzdaten gedacht.", image: "/previews/abivault-dashboard-1920.webp" },
  },
  "https://github.com/jeremy341/TorchVK": {
    en: { title: "TorchVK source", text: "The source code for TorchVK, an early research plan for PyTorch training through Vulkan.", image: "/previews/terms/repo-torchvk.webp" },
    de: { title: "TorchVK Quellcode", text: "Der Quellcode von TorchVK, einem Forschungsprojekt zu PyTorch-Training über Vulkan.", image: "/previews/terms/repo-torchvk.webp" },
  },
  "https://github.com/jeremy341/Mobilenet-fpga": {
    en: { title: "Mobilenet-fpga source", text: "The source code for the MobileNet quantization work. It has no FPGA code yet.", image: "/previews/terms/repo-mobilenet.webp" },
    de: { title: "Mobilenet-fpga Quellcode", text: "Der Quellcode der MobileNet-Quantisierung. Er enthält noch keinen FPGA-Code.", image: "/previews/terms/repo-mobilenet.webp" },
  },
  "https://github.com/jeremy341/microdroplets-ui": {
    en: { title: "Microdroplets UI source", text: "The source code for Microdroplets UI, which contains FluidicStudio.", image: "/previews/terms/repo-microdroplets.webp" },
    de: { title: "Microdroplets UI Quellcode", text: "Der Quellcode von Microdroplets UI, in dem FluidicStudio steckt.", image: "/previews/terms/repo-microdroplets.webp" },
  },
  "https://github.com/jeremy341/esp32-alarm-clock": {
    en: { title: "ESP32 alarm clock source", text: "The source code for the ESP32 alarm clock, my first real project.", image: "/previews/terms/repo-esp32.webp" },
    de: { title: "ESP32-Wecker Quellcode", text: "Der Quellcode des ESP32-Weckers, mein erstes richtiges Projekt.", image: "/previews/terms/repo-esp32.webp" },
  },
  "https://github.com/jeremy341": {
    en: { title: "GitHub profile", text: "Jeremy's GitHub profile." },
    de: { title: "GitHub-Profil", text: "Jeremys GitHub-Profil." },
  },
  "https://www.linkedin.com/in/jeremy-darko/": {
    en: { title: "LinkedIn profile", text: "Jeremy's LinkedIn profile." },
    de: { title: "LinkedIn-Profil", text: "Jeremys LinkedIn-Profil." },
  },
  "https://www.uni-due.de/ebs/": {
    en: { title: "EBS chair", text: "The Chair of Electronic Components and Circuits at the University of Duisburg-Essen, where I did my internship.", image: "/previews/ebs-chair.webp" },
    de: { title: "EBS-Lehrstuhl", text: "Der Lehrstuhl für Elektronische Bauelemente und Schaltungen an der Universität Duisburg-Essen, wo ich mein Praktikum gemacht habe.", image: "/previews/ebs-chair.webp" },
  },
  "https://stardance.space/certificate": {
    en: { title: "Certificate check", text: "The Stardance certificate page, where you enter a reference code to verify a certificate.", image: "/previews/stardance-certificate.webp" },
    de: { title: "Zertifikatsprüfung", text: "Die Prüfseite für Stardance-Zertifikate. Dort gibt man einen Referenzcode ein, um ein Zertifikat zu prüfen.", image: "/previews/stardance-certificate.webp" },
  },
  "https://hackclub.com/": {
    en: { title: "Hack Club", text: "A nonprofit movement of teenagers making cool projects. Stardance and Loadout are both Hack Club programs.", image: "/previews/hackclub.webp" },
    de: { title: "Hack Club", text: "Eine gemeinnützige Bewegung von Jugendlichen, die coole Projekte bauen. Stardance und Loadout sind beides Hack-Club-Programme.", image: "/previews/hackclub.webp" },
  },
  "https://stardance.hackclub.com/": {
    en: { title: "Stardance", text: "A free online summer program for teens 13 to 18. Build a project, log your hours and earn prizes.", image: "/previews/stardance.webp" },
    de: { title: "Stardance", text: "Ein kostenloses Online-Sommerprogramm für Jugendliche von 13 bis 18. Ein Projekt bauen, Stunden erfassen und Preise gewinnen.", image: "/previews/stardance.webp" },
  },
  "https://project.hackclub.com/overview/info/": {
    en: { title: "YSWS", text: "You Ship, We Ship: a Hack Club model where you build and ship a project and get a reward back.", image: "/previews/ysws.webp" },
    de: { title: "YSWS", text: "You Ship, We Ship: ein Hack-Club-Modell, bei dem man ein Projekt baut, veröffentlicht und dafür eine Belohnung bekommt.", image: "/previews/ysws.webp" },
  },
  "https://loadout.dino.icu/": {
    en: { title: "LOADOUT", text: "A proposal YSWS that would let people come to Germany for free for a three-day hackathon if they create enough projects.", image: "/previews/loadout.webp" },
    de: { title: "LOADOUT", text: "Ein Vorschlag für eine YSWS, mit der Leute für einen kostenlosen dreitägigen Hackathon nach Deutschland kommen könnten, wenn sie genug Projekte bauen.", image: "/previews/loadout.webp" },
  },
  "https://bambulab.com/": {
    en: { title: "Bambu Lab", text: "A 3D printer maker. Jeremy got a Bambu Lab printer for free because of Poorup.", image: "/previews/bambulab.webp" },
    de: { title: "Bambu Lab", text: "Ein Hersteller von 3D-Druckern. Jeremy hat dank Poorup einen Bambu-Lab-Drucker kostenlos bekommen.", image: "/previews/bambulab.webp" },
  },
  "https://stasis.hackclub.com/": {
    en: { title: "Stasis", text: "A Hack Club program where you design and build hardware projects and get money for the parts.", image: "/previews/terms/stasis.webp" },
    de: { title: "Stasis", text: "Ein Hack-Club-Programm, bei dem man Hardware-Projekte entwirft und baut und Geld für die Teile bekommt.", image: "/previews/terms/stasis.webp" },
  },
  "https://dino-lite.eu/": {
    en: { title: "Dino-Lite", text: "A brand of USB digital microscopes. FluidicStudio is built to work with one of them.", image: "/previews/terms/dino-lite.webp" },
    de: { title: "Dino-Lite", text: "Eine Marke für USB-Digitalmikroskope. FluidicStudio ist für eines davon gebaut.", image: "/previews/terms/dino-lite.webp" },
  },
  "https://www.bartels-mikrotechnik.de/": {
    en: { title: "Bartels Mikrotechnik", text: "A company in Dortmund that makes micropumps for liquids and gases.", image: "/previews/terms/bartels.webp" },
    de: { title: "Bartels Mikrotechnik", text: "Ein Unternehmen aus Dortmund, das Mikropumpen für Flüssigkeiten und Gase baut.", image: "/previews/terms/bartels.webp" },
  },
  "https://sensirion.com/": {
    en: { title: "Sensirion", text: "A Swiss maker of sensors, including the liquid flow sensor whose readings FluidicStudio logs.", image: "/previews/terms/sensirion.webp" },
    de: { title: "Sensirion", text: "Ein Schweizer Hersteller von Sensoren, unter anderem des Durchflusssensors, dessen Messwerte FluidicStudio aufzeichnet.", image: "/previews/terms/sensirion.webp" },
  },
  "https://www.ultralytics.com/": {
    en: { title: "Ultralytics", text: "The company behind YOLO, the detection models I trained MIRA with.", image: "/previews/terms/ultralytics.webp" },
    de: { title: "Ultralytics", text: "Die Firma hinter YOLO, den Erkennungsmodellen, mit denen ich MIRA trainiert habe.", image: "/previews/terms/ultralytics.webp" },
  },
  "https://docs.ultralytics.com/": {
    en: { title: "YOLO", text: "A family of fast object detection models. MIRA uses YOLO11n, a small version.", image: "/previews/terms/yolo.webp" },
    de: { title: "YOLO", text: "Eine Familie schneller Modelle zur Objekterkennung. MIRA nutzt YOLO11n, eine kleine Version.", image: "/previews/terms/yolo.webp" },
  },
  "https://www.kaggle.com/": {
    en: { title: "Kaggle", text: "A data science platform with free notebooks that include GPUs.", image: "/previews/terms/kaggle.webp" },
    de: { title: "Kaggle", text: "Eine Data-Science-Plattform mit kostenlosen Notebooks, die GPUs enthalten.", image: "/previews/terms/kaggle.webp" },
  },
  "https://colab.research.google.com/": {
    en: { title: "Google Colab", text: "Google's free notebook service with GPUs for running Python.", image: "/previews/terms/colab.webp" },
    de: { title: "Google Colab", text: "Googles kostenloser Notebook-Dienst mit GPUs zum Ausführen von Python.", image: "/previews/terms/colab.webp" },
  },
  "https://roboflow.com/": {
    en: { title: "Roboflow", text: "A platform for building and sharing image datasets for computer vision.", image: "/previews/terms/roboflow.webp" },
    de: { title: "Roboflow", text: "Eine Plattform zum Aufbauen und Teilen von Bilddatensätzen für Computer Vision.", image: "/previews/terms/roboflow.webp" },
  },
  "https://tacodataset.org/": {
    en: { title: "TACO", text: "A dataset of photos of litter, labelled for detection." },
    de: { title: "TACO", text: "Ein Datensatz mit Fotos von Müll, beschriftet für die Erkennung." },
  },
  "https://github.com/garythung/trashnet": {
    en: { title: "TrashNet", text: "A dataset of waste photos, first made as a Stanford University project.", image: "/previews/terms/trashnet.webp" },
    de: { title: "TrashNet", text: "Ein Datensatz mit Müllfotos, ursprünglich als Projekt der Stanford University entstanden.", image: "/previews/terms/trashnet.webp" },
  },
  "https://github.com/FoundationVision/ByteTrack": {
    en: { title: "ByteTrack", text: "A method that follows objects from frame to frame in a video.", image: "/previews/terms/bytetrack.webp" },
    de: { title: "ByteTrack", text: "Eine Methode, die Objekte von Bild zu Bild in einem Video verfolgt.", image: "/previews/terms/bytetrack.webp" },
  },
  "https://socket.io/": {
    en: { title: "Socket.IO", text: "A library for real-time messages between a browser and a server.", image: "/previews/terms/socketio.webp" },
    de: { title: "Socket.IO", text: "Eine Bibliothek für Echtzeit-Nachrichten zwischen Browser und Server.", image: "/previews/terms/socketio.webp" },
  },
  "https://fastapi.tiangolo.com/": {
    en: { title: "FastAPI", text: "A Python framework for building web APIs and dashboards.", image: "/previews/terms/fastapi.webp" },
    de: { title: "FastAPI", text: "Ein Python-Framework zum Bauen von Web-APIs und Dashboards.", image: "/previews/terms/fastapi.webp" },
  },
  "https://opencv.org/": {
    en: { title: "OpenCV", text: "An open-source library for camera and image processing." },
    de: { title: "OpenCV", text: "Eine Open-Source-Bibliothek für Kamera- und Bildverarbeitung." },
  },
  "https://riverbankcomputing.com/software/pyqt/": {
    en: { title: "PyQt6", text: "Python bindings for Qt, a toolkit for building desktop windows and buttons.", image: "/previews/terms/pyqt.webp" },
    de: { title: "PyQt6", text: "Python-Anbindung für Qt, einen Werkzeugkasten für Desktop-Fenster und Schaltflächen.", image: "/previews/terms/pyqt.webp" },
  },
  "https://www.vulkan.org/": {
    en: { title: "Vulkan", text: "A graphics and compute API that runs on most modern GPUs.", image: "/previews/terms/vulkan.webp" },
    de: { title: "Vulkan", text: "Eine Grafik- und Compute-Schnittstelle, die auf fast allen modernen GPUs läuft.", image: "/previews/terms/vulkan.webp" },
  },
  "https://pytorch.org/": {
    en: { title: "PyTorch", text: "A machine learning framework for Python.", image: "/previews/terms/pytorch.webp" },
    de: { title: "PyTorch", text: "Ein Framework für maschinelles Lernen in Python.", image: "/previews/terms/pytorch.webp" },
  },
  "https://onnx.ai/": {
    en: { title: "ONNX", text: "An open format for machine learning models, so they can run in different tools.", image: "/previews/terms/onnx.webp" },
    de: { title: "ONNX", text: "Ein offenes Format für Machine-Learning-Modelle, damit sie in verschiedenen Werkzeugen laufen.", image: "/previews/terms/onnx.webp" },
  },
  "https://www.tensorflow.org/lite": {
    en: { title: "TensorFlow Lite", text: "A format and runtime for running small models on phones and other devices.", image: "/previews/terms/tflite.webp" },
    de: { title: "TensorFlow Lite", text: "Ein Format und eine Laufzeit, um kleine Modelle auf Handys und anderen Geräten laufen zu lassen.", image: "/previews/terms/tflite.webp" },
  },
  "https://ai.google.dev/edge/litert": {
    en: { title: "LiteRT", text: "Google's runtime for running models on devices, the newer name for TensorFlow Lite.", image: "/previews/terms/litert.webp" },
    de: { title: "LiteRT", text: "Googles Laufzeit für Modelle auf Geräten, der neuere Name für TensorFlow Lite.", image: "/previews/terms/litert.webp" },
  },
  "https://codescene.com/": {
    en: { title: "CodeScene", text: "A tool that scores code health and flags complex files.", image: "/previews/terms/codescene.webp" },
    de: { title: "CodeScene", text: "Ein Werkzeug, das die Code-Gesundheit bewertet und komplexe Dateien markiert.", image: "/previews/terms/codescene.webp" },
  },
  "https://clerk.com/": {
    en: { title: "Clerk", text: "A service for sign-in and user organizations in web apps.", image: "/previews/terms/clerk.webp" },
    de: { title: "Clerk", text: "Ein Dienst für Anmeldung und Organisationen in Web-Apps.", image: "/previews/terms/clerk.webp" },
  },
  "https://supabase.com/": {
    en: { title: "Supabase", text: "A hosted PostgreSQL database with file storage and security rules.", image: "/previews/terms/supabase.webp" },
    de: { title: "Supabase", text: "Eine gehostete PostgreSQL-Datenbank mit Dateispeicher und Sicherheitsregeln.", image: "/previews/terms/supabase.webp" },
  },
  "https://nextjs.org/": {
    en: { title: "Next.js", text: "A React framework for building web apps.", image: "/previews/terms/nextjs.webp" },
    de: { title: "Next.js", text: "Ein React-Framework zum Bauen von Web-Apps.", image: "/previews/terms/nextjs.webp" },
  },
  "https://www.ims.fraunhofer.de/": {
    en: { title: "Fraunhofer IMS", text: "A Fraunhofer institute for microelectronic systems, based in Duisburg.", image: "/previews/terms/fraunhofer.webp" },
    de: { title: "Fraunhofer IMS", text: "Ein Fraunhofer-Institut für mikroelektronische Systeme mit Sitz in Duisburg.", image: "/previews/terms/fraunhofer.webp" },
  },
  "https://openai.com/": {
    en: { title: "OpenAI", text: "The company behind the GPT models and Codex, a coding assistant." },
    de: { title: "OpenAI", text: "Das Unternehmen hinter den GPT-Modellen und Codex, einem Assistenten für Code." },
  },
  "https://www.jugend-forscht.de/": {
    en: { title: "Jugend forscht", text: "A German competition for young researchers.", image: "/previews/terms/jugend.webp" },
    de: { title: "Jugend forscht", text: "Ein deutscher Wettbewerb für junge Forscherinnen und Forscher.", image: "/previews/terms/jugend.webp" },
  },
  "https://www.roblox.com/": {
    en: { title: "Roblox", text: "An online platform where people make and play games.", image: "/previews/terms/roblox.webp" },
    de: { title: "Roblox", text: "Eine Online-Plattform, auf der Menschen Spiele bauen und spielen.", image: "/previews/terms/roblox.webp" },
  },
  "https://scratch.mit.edu/": {
    en: { title: "Scratch", text: "A block-based programming language for beginners, from MIT.", image: "/previews/terms/scratch.webp" },
    de: { title: "Scratch", text: "Eine blockbasierte Programmiersprache für Einsteiger, vom MIT.", image: "/previews/terms/scratch.webp" },
  },
  "https://cs50.harvard.edu/": {
    en: { title: "CS50", text: "Harvard's introduction to computer science, free online.", image: "/previews/terms/cs50.webp" },
    de: { title: "CS50", text: "Harvards Einführung in die Informatik, kostenlos online.", image: "/previews/terms/cs50.webp" },
  },
  "https://www.leagueoflegends.com/": {
    en: { title: "League of Legends", text: "A team-based online game.", image: "/previews/terms/league.webp" },
    de: { title: "League of Legends", text: "Ein Online-Teamspiel.", image: "/previews/terms/league.webp" },
  },
  "https://www.minecraft.net/": {
    en: { title: "Minecraft", text: "A sandbox game about building with blocks." },
    de: { title: "Minecraft", text: "Ein Sandbox-Spiel, bei dem man mit Blöcken baut." },
  },
};

/** The cards for outside links, in the language of the page. */
export function outsidePreviews(lang: "en" | "de"): Record<string, Card> {
  return Object.fromEntries(Object.entries(outside).map(([url, entry]) => [url, entry[lang]]));
}
