import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() => runApp(const MinecraftAIPlayerApp());

class MinecraftAIPlayerApp extends StatelessWidget {
  const MinecraftAIPlayerApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Minecraft AI Player',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF36A56A), brightness: Brightness.dark),
        useMaterial3: true,
        scaffoldBackgroundColor: const Color(0xFF101713),
        cardTheme: const CardThemeData(color: Color(0xFF1A251E), elevation: 0),
      ),
      home: const HomePage(),
    );
  }
}

class HomePage extends StatefulWidget {
  const HomePage({super.key});
  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  final _host = TextEditingController(text: 'mcverse.aternos.me');
  final _port = TextEditingController(text: '38318');
  final _botName = TextEditingController(text: 'TX ITACHI3268');
  final _owners = TextEditingController(text: 'AG Ryuma, kabutrr, Agent 4k #1619');
  String _edition = 'Bedrock';
  String _javaAuth = 'Microsoft account';
  bool _runtimeReady = false;

  @override
  void initState() {
    super.initState();
    _loadSettings();
  }

  Future<void> _loadSettings() async {
    final prefs = await SharedPreferences.getInstance();
    if (!mounted) return;
    setState(() {
      _host.text = prefs.getString('host') ?? _host.text;
      _port.text = prefs.getString('port') ?? _port.text;
      _botName.text = prefs.getString('botName') ?? _botName.text;
      _owners.text = prefs.getString('owners') ?? _owners.text;
      _edition = prefs.getString('edition') ?? _edition;
      _javaAuth = prefs.getString('javaAuth') ?? _javaAuth;
    });
  }

  Future<void> _saveSettings() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('host', _host.text.trim());
    await prefs.setString('port', _port.text.trim());
    await prefs.setString('botName', _botName.text.trim());
    await prefs.setString('owners', _owners.text.trim());
    await prefs.setString('edition', _edition);
    await prefs.setString('javaAuth', _javaAuth);
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Settings saved on this device.')));
  }

  @override
  void dispose() {
    _host.dispose();
    _port.dispose();
    _botName.dispose();
    _owners.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Minecraft AI Player', style: TextStyle(fontWeight: FontWeight.bold)),
        actions: [IconButton(onPressed: _saveSettings, icon: const Icon(Icons.save_outlined), tooltip: 'Save settings')],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                const Icon(Icons.smart_toy_outlined, size: 30, color: Color(0xFF65D995)),
                const SizedBox(width: 10),
                const Expanded(child: Text('Local bot engine', style: TextStyle(fontSize: 19, fontWeight: FontWeight.bold))),
                Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5), decoration: BoxDecoration(color: Colors.orange.withValues(alpha: .15), borderRadius: BorderRadius.circular(20)), child: const Text('SETUP', style: TextStyle(color: Colors.orange, fontSize: 11, fontWeight: FontWeight.bold))),
              ]),
              const SizedBox(height: 10),
              const Text('The Android app interface is being prepared. The embedded Java and Bedrock runtime is not connected yet. No server connection will be attempted until that integration is complete.', style: TextStyle(color: Colors.white70, height: 1.4)),
              const SizedBox(height: 14),
              const LinearProgressIndicator(value: 0.2),
              const SizedBox(height: 8),
              const Text('Milestone 1: Android app foundation', style: TextStyle(fontSize: 12, color: Colors.white60)),
            ]),
          )),
          const SizedBox(height: 18),
          const _SectionTitle('SERVER CONNECTION'),
          const SizedBox(height: 8),
          DropdownButtonFormField<String>(
            value: _edition,
            decoration: const InputDecoration(labelText: 'Minecraft edition', border: OutlineInputBorder()),
            items: const [DropdownMenuItem(value: 'Bedrock', child: Text('Bedrock Edition')), DropdownMenuItem(value: 'Java', child: Text('Java Edition'))],
            onChanged: (v) => setState(() => _edition = v ?? 'Bedrock'),
          ),
          const SizedBox(height: 12),
          TextField(controller: _host, decoration: const InputDecoration(labelText: 'Server IP / hostname', hintText: 'play.example.com', border: OutlineInputBorder())),
          const SizedBox(height: 12),
          TextField(controller: _port, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Server port', border: OutlineInputBorder())),
          const SizedBox(height: 12),
          TextField(controller: _botName, decoration: const InputDecoration(labelText: 'Bot profile / gamertag', border: OutlineInputBorder())),
          if (_edition == 'Java') ...[
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              value: _javaAuth,
              decoration: const InputDecoration(labelText: 'Java authentication', border: OutlineInputBorder()),
              items: const [
                DropdownMenuItem(value: 'Microsoft account', child: Text('Microsoft account')),
                DropdownMenuItem(value: 'Offline mode (server-permitted only)', child: Text('Offline mode (server-permitted only)')),
              ],
              onChanged: (v) => setState(() => _javaAuth = v ?? 'Microsoft account'),
            ),
            const Padding(padding: EdgeInsets.only(top: 8), child: Text('Both authentication methods are planned. Offline mode only works on servers explicitly configured to allow it.', style: TextStyle(color: Colors.white60, fontSize: 12))),
          ],
          const SizedBox(height: 22),
          const _SectionTitle('OWNER ACCESS'),
          const SizedBox(height: 8),
          TextField(controller: _owners, minLines: 2, maxLines: 4, decoration: const InputDecoration(labelText: 'Allowed owner gamertags', helperText: 'Separate names with commas. The bot will enforce this list server-side.', border: OutlineInputBorder())),
          const SizedBox(height: 8),
          const Text('Never enter Microsoft passwords or verification codes here. Account sign-in will use the official authentication flow.', style: TextStyle(color: Colors.white60, fontSize: 12)),
          const SizedBox(height: 22),
          FilledButton.icon(onPressed: _saveSettings, icon: const Icon(Icons.save), label: const Text('Save configuration')),
          const SizedBox(height: 10),
          OutlinedButton.icon(onPressed: _runtimeReady ? () {} : null, icon: const Icon(Icons.play_arrow), label: const Text('START BOT — runtime integration pending')),
          const SizedBox(height: 8),
          OutlinedButton.icon(onPressed: null, icon: const Icon(Icons.stop), label: const Text('STOP BOT')),
          const SizedBox(height: 20),
          const Center(child: Text('Runs locally on this Android device • No Railway bot hosting', style: TextStyle(color: Colors.white54, fontSize: 12))),
        ],
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Text(text, style: const TextStyle(color: Color(0xFF75D99C), fontSize: 12, fontWeight: FontWeight.bold, letterSpacing: 1.2));
}
