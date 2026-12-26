import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:node_flutter/node_flutter.dart';
import 'dart:async';
import 'package:shared_preferences/shared_preferences.dart';

import 'firebase_options.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(options: DefaultFirebaseOptions.android);
  runApp(const MinecraftAIPlayerApp());
}

class MinecraftAIPlayerApp extends StatelessWidget {
  const MinecraftAIPlayerApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'Minecraft AI Player',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(
            seedColor: const Color(0xFF36A56A),
            brightness: Brightness.dark,
          ),
          useMaterial3: true,
          scaffoldBackgroundColor: const Color(0xFF101713),
          cardTheme: const CardThemeData(
            color: Color(0xFF1A251E),
            elevation: 0,
          ),
        ),
        home: const AuthGate(),
      );
}

class AuthGate extends StatelessWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context) => StreamBuilder<User?>(
        stream: FirebaseAuth.instance.authStateChanges(),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Scaffold(
              body: Center(child: CircularProgressIndicator()),
            );
          }
          return snapshot.data == null ? const SignInPage() : const HomePage();
        },
      );
}

class SignInPage extends StatefulWidget {
  const SignInPage({super.key});

  @override
  State<SignInPage> createState() => _SignInPageState();
}

class _SignInPageState extends State<SignInPage> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _createAccount = false;
  bool _busy = false;

  Future<void> _submit() async {
    if (_email.text.trim().isEmpty || _password.text.length < 6) {
      _message('Enter an email and a password with at least 6 characters.');
      return;
    }
    setState(() => _busy = true);
    try {
      if (_createAccount) {
        await FirebaseAuth.instance.createUserWithEmailAndPassword(
          email: _email.text.trim(),
          password: _password.text,
        );
      } else {
        await FirebaseAuth.instance.signInWithEmailAndPassword(
          email: _email.text.trim(),
          password: _password.text,
        );
      }
    } on FirebaseAuthException catch (e) {
      _message(e.message ?? 'Authentication failed.');
    } catch (_) {
      _message('Could not connect. Check your internet and try again.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _message(String value) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(value)));
  }

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Minecraft AI Player')),
        body: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(22),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Icon(Icons.cloud_outlined, size: 58, color: Color(0xFF75D99C)),
                  const SizedBox(height: 12),
                  Text(
                    _createAccount ? 'Create your cloud account' : 'Sign in to sync',
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 23, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Your server settings and bot profile can sync through your private Firebase account.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Colors.white70),
                  ),
                  const SizedBox(height: 24),
                  TextField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    autofillHints: const [AutofillHints.email],
                    decoration: const InputDecoration(labelText: 'Email', border: OutlineInputBorder()),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _password,
                    obscureText: true,
                    autofillHints: const [AutofillHints.password],
                    decoration: const InputDecoration(labelText: 'Password (minimum 6 characters)', border: OutlineInputBorder()),
                  ),
                  const SizedBox(height: 18),
                  FilledButton(
                    onPressed: _busy ? null : _submit,
                    child: _busy
                        ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2))
                        : Text(_createAccount ? 'CREATE ACCOUNT' : 'SIGN IN'),
                  ),
                  TextButton(
                    onPressed: _busy ? null : () => setState(() => _createAccount = !_createAccount),
                    child: Text(_createAccount ? 'Already have an account? Sign in' : 'New here? Create an account'),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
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
  bool _loading = true;
  bool _saving = false;
  String _syncStatus = 'Loading cloud settings…';
  bool _engineStarting = false;
  bool _engineReady = false;
  String _engineStatus = 'Not started';
  StreamSubscription<Map<String, dynamic>>? _engineSubscription;

  DocumentReference<Map<String, dynamic>> get _settingsDoc =>
      FirebaseFirestore.instance
          .collection('users')
          .doc(FirebaseAuth.instance.currentUser!.uid)
          .collection('settings')
          .doc('app');

  @override
  void initState() {
    super.initState();
    _loadSettings();
  }

  Map<String, dynamic> _settingsMap() => {
        'host': _host.text.trim(),
        'port': _port.text.trim(),
        'botName': _botName.text.trim(),
        'owners': _owners.text.trim(),
        'edition': _edition,
        'javaAuth': _javaAuth,
        'updatedAt': FieldValue.serverTimestamp(),
      };

  Future<void> _applySettings(Map<String, dynamic> data) async {
    if (!mounted) return;
    setState(() {
      _host.text = data['host'] as String? ?? _host.text;
      _port.text = data['port'] as String? ?? _port.text;
      _botName.text = data['botName'] as String? ?? _botName.text;
      _owners.text = data['owners'] as String? ?? _owners.text;
      _edition = data['edition'] as String? ?? _edition;
      _javaAuth = data['javaAuth'] as String? ?? _javaAuth;
    });
  }

  Future<void> _startLocalEngine() async {
    if (_engineStarting || _engineReady) return;
    setState(() {
      _engineStarting = true;
      _engineStatus = 'Starting embedded Node.js…';
    });
    try {
      _engineSubscription ??= Nodejs.onMessageReceived.listen((event) {
        final channel = (event['channelName'] ?? event['tag'])?.toString();
        final message = event['message']?.toString();
        if (channel == 'engine' && message == 'READY' && mounted) {
          setState(() {
            _engineReady = true;
            _engineStarting = false;
            _engineStatus = 'Local Node.js engine ready';
          });
        }
      });
      await Nodejs.start();
      if (mounted && !_engineReady) {
        setState(() => _engineStatus = 'Node.js launched; waiting for engine handshake…');
      }
    } catch (error) {
      if (mounted) {
        setState(() {
          _engineStarting = false;
          _engineStatus = 'Engine failed to start: $error';
        });
      }
    }
  }

  Future<void> _loadSettings() async {
    final prefs = await SharedPreferences.getInstance();
    final local = <String, dynamic>{
      'host': prefs.getString('host') ?? _host.text,
      'port': prefs.getString('port') ?? _port.text,
      'botName': prefs.getString('botName') ?? _botName.text,
      'owners': prefs.getString('owners') ?? _owners.text,
      'edition': prefs.getString('edition') ?? _edition,
      'javaAuth': prefs.getString('javaAuth') ?? _javaAuth,
    };
    await _applySettings(local);
    try {
      final cloud = await _settingsDoc.get();
      if (cloud.exists && cloud.data() != null) {
        await _applySettings(cloud.data()!);
        await _cacheSettings(cloud.data()!);
        if (mounted) setState(() => _syncStatus = 'Cloud settings synced');
      } else {
        if (mounted) setState(() => _syncStatus = 'Signed in • save to create cloud backup');
      }
    } catch (_) {
      if (mounted) setState(() => _syncStatus = 'Offline • showing saved device settings');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _cacheSettings(Map<String, dynamic> data) async {
    final prefs = await SharedPreferences.getInstance();
    for (final key in ['host', 'port', 'botName', 'owners', 'edition', 'javaAuth']) {
      final value = data[key];
      if (value is String) await prefs.setString(key, value);
    }
  }

  Future<void> _saveSettings() async {
    setState(() => _saving = true);
    final data = _settingsMap();
    try {
      await _cacheSettings(data);
      await _settingsDoc.set(data, SetOptions(merge: true));
      if (mounted) setState(() => _syncStatus = 'Saved to Firebase cloud and device cache');
      _message('Settings synced to your cloud account.');
    } catch (_) {
      if (mounted) setState(() => _syncStatus = 'Saved on device • cloud sync failed');
      _message('Saved locally. Cloud sync failed; check your internet and Firestore rules.');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _message(String value) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(value)));
  }

  @override
  void dispose() {
    _host.dispose();
    _port.dispose();
    _botName.dispose();
    _owners.dispose();
    _engineSubscription?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
          title: const Text('Minecraft AI Player', style: TextStyle(fontWeight: FontWeight.bold)),
          actions: [
            IconButton(
              tooltip: 'Sign out',
              onPressed: () => FirebaseAuth.instance.signOut(),
              icon: const Icon(Icons.logout),
            ),
          ],
        ),
        body: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(18),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Row(children: [
                    Icon(Icons.cloud_done_outlined, size: 28, color: Color(0xFF65D995)),
                    SizedBox(width: 10),
                    Expanded(child: Text('Cloud account', style: TextStyle(fontSize: 19, fontWeight: FontWeight.bold))),
                  ]),
                  const SizedBox(height: 8),
                  Text(FirebaseAuth.instance.currentUser?.email ?? 'Signed in', style: const TextStyle(color: Colors.white70)),
                  const SizedBox(height: 6),
                  Text(_loading ? 'Loading…' : _syncStatus, style: const TextStyle(color: Color(0xFF75D99C), fontSize: 12)),
                ]),
              ),
            ),
            const SizedBox(height: 18),
            const _SectionTitle('LOCAL BOT ENGINE'),
            const SizedBox(height: 8),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(children: [
                      Icon(
                        _engineReady ? Icons.check_circle : Icons.memory,
                        color: _engineReady ? const Color(0xFF75D99C) : Colors.white70,
                      ),
                      const SizedBox(width: 10),
                      Expanded(child: Text(_engineStatus)),
                    ]),
                    const SizedBox(height: 12),
                    FilledButton.icon(
                      onPressed: _engineStarting || _engineReady ? null : _startLocalEngine,
                      icon: const Icon(Icons.play_arrow),
                      label: Text(_engineStarting ? 'STARTING…' : _engineReady ? 'ENGINE RUNNING' : 'START LOCAL ENGINE'),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Stage 1 test: starts the embedded Node.js engine on this phone and checks its message bridge. Minecraft Bedrock connection is not enabled yet.',
                      style: TextStyle(color: Colors.white70, height: 1.4, fontSize: 12),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 18),
            const _SectionTitle('SERVER CONNECTION'),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              value: _edition,
              decoration: const InputDecoration(labelText: 'Minecraft edition', border: OutlineInputBorder()),
              items: const [
                DropdownMenuItem(value: 'Bedrock', child: Text('Bedrock Edition')),
                DropdownMenuItem(value: 'Java', child: Text('Java Edition')),
              ],
              onChanged: (v) => setState(() => _edition = v ?? 'Bedrock'),
            ),
            const SizedBox(height: 12),
            TextField(controller: _host, decoration: const InputDecoration(labelText: 'Server IP / hostname', border: OutlineInputBorder())),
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
            ],
            const SizedBox(height: 20),
            const _SectionTitle('OWNER ACCESS'),
            const SizedBox(height: 8),
            TextField(
              controller: _owners,
              minLines: 2,
              maxLines: 4,
              decoration: const InputDecoration(
                labelText: 'Allowed owner gamertags',
                helperText: 'Separate names with commas.',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 18),
            FilledButton.icon(
              onPressed: _saving || _loading ? null : _saveSettings,
              icon: const Icon(Icons.cloud_upload_outlined),
              label: Text(_saving ? 'SAVING…' : 'SAVE & SYNC TO CLOUD'),
            ),
            const SizedBox(height: 10),
            const Center(
              child: Text(
                'Settings sync to Firebase; bot runtime still runs on this Android device.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.white54, fontSize: 12),
              ),
            ),
          ],
        ),
      );
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Text(
        text,
        style: const TextStyle(
          color: Color(0xFF75D99C),
          fontSize: 12,
          fontWeight: FontWeight.bold,
          letterSpacing: 1.2,
        ),
      );
}
