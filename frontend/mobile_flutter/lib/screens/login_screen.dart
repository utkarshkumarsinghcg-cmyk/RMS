import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../state/auth_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final GlobalKey<FormState> _formKey = GlobalKey<FormState>();
  final TextEditingController _email = TextEditingController();
  final TextEditingController _password = TextEditingController();
  bool _obscure = true;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    FocusScope.of(context).unfocus();
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final auth = context.read<AuthState>();
    await auth.login(_email.text, _password.text);
  }

  void _quickFill() {
    context.read<AuthState>().clearError();
    setState(() {
      _email.text = 'waiter@rms.com';
      _password.text = 'Password123';
    });
  }

  Future<void> _openServerSettings() async {
    final auth = context.read<AuthState>();
    final controller = TextEditingController(text: auth.baseUrl);
    final result = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        backgroundColor: MiseColors.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text('Server address', style: MiseTheme.display(size: 23)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            const Text(
              'The staff app talks to your Mise API directly. Defaults to production Render HTTPS; use your LAN IP for local testing.',
              style: TextStyle(fontSize: 12, height: 1.5, color: MiseColors.muted),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: controller,
              keyboardType: TextInputType.url,
              autocorrect: false,
              decoration: const InputDecoration(
                labelText: 'API base URL',
                hintText: 'https://rms-api-cmlv.onrender.com',
              ),
            ),
          ],
        ),
        actions: <Widget>[
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(controller.text),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (result != null && result.trim().isNotEmpty) {
      await auth.setServerUrl(result);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Row(
                children: <Widget>[
                  const MiseLogo(size: 26),
                  const Spacer(),
                  IconButton(
                    onPressed: _openServerSettings,
                    tooltip: 'Server settings',
                    icon: const Icon(Icons.dns_outlined, size: 20, color: MiseColors.muted),
                  ),
                ],
              ),
              const SizedBox(height: 26),
              Text('STAFF SIGN IN', style: MiseTheme.eyebrow),
              const SizedBox(height: 8),
              RichText(
                text: TextSpan(
                  style: MiseTheme.display(size: 44, height: 0.98, letterSpacing: -1.6),
                  children: <TextSpan>[
                    const TextSpan(text: 'Service,\n'),
                    TextSpan(
                      text: 'in hand.',
                      style: MiseTheme.display(
                        size: 44,
                        height: 0.98,
                        letterSpacing: -1.6,
                        style: FontStyle.italic,
                        color: MiseColors.saffron,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              const Text(
                'The floor, the pass, and the guest\'s bill in one pocket. Sign in with your Mise staff account.',
                style: TextStyle(fontSize: 13, height: 1.55, color: MiseColors.muted),
              ),
              const SizedBox(height: 22),
              MiseCard(
                padding: const EdgeInsets.fromLTRB(16, 18, 16, 16),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text('Your account', style: MiseTheme.display(size: 20)),
                      const SizedBox(height: 14),
                      TextFormField(
                        controller: _email,
                        keyboardType: TextInputType.emailAddress,
                        textInputAction: TextInputAction.next,
                        autocorrect: false,
                        autofillHints: const <String>[AutofillHints.email],
                        decoration: const InputDecoration(
                          labelText: 'Email',
                          hintText: 'waiter@rms.com',
                          prefixIcon: Icon(Icons.alternate_email, size: 18),
                        ),
                        validator: (value) {
                          final text = value?.trim() ?? '';
                          if (text.isEmpty) return 'Enter your email address';
                          if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(text)) {
                            return 'That does not look like an email';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _password,
                        obscureText: _obscure,
                        textInputAction: TextInputAction.done,
                        autofillHints: const <String>[AutofillHints.password],
                        onFieldSubmitted: (_) => _submit(),
                        decoration: InputDecoration(
                          labelText: 'Password',
                          hintText: '••••••••',
                          prefixIcon: const Icon(Icons.lock_outline, size: 18),
                          suffixIcon: IconButton(
                            onPressed: () => setState(() => _obscure = !_obscure),
                            tooltip: _obscure ? 'Show password' : 'Hide password',
                            icon: Icon(
                              _obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                              size: 18,
                            ),
                          ),
                        ),
                        validator: (value) =>
                            (value == null || value.isEmpty) ? 'Enter your password' : null,
                      ),
                      if (auth.error != null) ...<Widget>[
                        const SizedBox(height: 12),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: MiseColors.redSoft,
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(color: const Color(0xFFE6C2BE)),
                          ),
                          child: Text(
                            auth.error!,
                            style: const TextStyle(fontSize: 11.5, height: 1.4, color: Color(0xFF6E2427)),
                          ),
                        ),
                      ],
                      const SizedBox(height: 16),
                      MiseButton(
                        label: 'Sign in to the floor',
                        expand: true,
                        loading: auth.busy,
                        onPressed: _submit,
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: <Widget>[
                          const Expanded(
                            child: Text(
                              'Demo waiter account',
                              style: TextStyle(fontSize: 10.5, color: MiseColors.muted),
                            ),
                          ),
                          TextButton(
                            onPressed: _quickFill,
                            child: const Text('Fill credentials', style: TextStyle(fontSize: 11.5)),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: MiseColors.bone.withOpacity(0.6),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: MiseColors.line),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    const Icon(Icons.wifi_tethering, size: 16, color: MiseColors.sage),
                    const SizedBox(width: 9),
                    Expanded(
                      child: Text(
                        'Talking to ${auth.baseUrl}. If the app cannot connect, open the server setting above and use your computer\'s Wi-Fi address.',
                        style: const TextStyle(fontSize: 10.5, height: 1.5, color: MiseColors.muted),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              Center(
                child: Text(
                  'MISE · IN PLACE',
                  style: MiseTheme.eyebrow.copyWith(letterSpacing: 2.4),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
