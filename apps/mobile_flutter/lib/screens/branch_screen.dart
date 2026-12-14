import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../state/auth_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

class BranchScreen extends StatelessWidget {
  const BranchScreen({super.key});

  Future<void> _select(BuildContext context, int index) async {
    final auth = context.read<AuthState>();
    final branch = auth.branches[index];
    final ok = await auth.selectBranch(branch);
    if (!context.mounted) return;
    if (!ok) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(auth.error ?? 'Could not switch branch')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    final branches = auth.branches;
    final business = auth.business;

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: <Widget>[
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
              child: Row(
                children: <Widget>[
                  const MiseLogo(size: 25),
                  const Spacer(),
                  MiseAvatar(name: auth.user?.name, size: 34),
                  const SizedBox(width: 9),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(
                        auth.user?.name ?? 'Staff',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: MiseColors.ink),
                      ),
                      Text(
                        auth.user?.email ?? '',
                        style: const TextStyle(fontSize: 9.5, color: MiseColors.muted),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(20, 30, 20, 20),
                children: <Widget>[
                  Text('FRONT OF HOUSE', style: MiseTheme.eyebrow),
                  const SizedBox(height: 8),
                  RichText(
                    text: TextSpan(
                      style: MiseTheme.display(size: 36, height: 1.0, letterSpacing: -1.3),
                      children: <TextSpan>[
                        const TextSpan(text: 'Which floor\nare you '),
                        TextSpan(
                          text: 'on?',
                          style: MiseTheme.display(
                            size: 36,
                            height: 1.0,
                            letterSpacing: -1.3,
                            style: FontStyle.italic,
                            color: MiseColors.saffron,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    '${business?.name ?? 'Your business'} runs ${branches.length} location${branches.length == 1 ? '' : 's'}. Your tables, orders, and shift are scoped to the branch you pick.',
                    style: const TextStyle(fontSize: 12.5, height: 1.55, color: MiseColors.muted),
                  ),
                  const SizedBox(height: 22),
                  if (branches.isEmpty)
                    MiseCard(
                      child: Column(
                        children: <Widget>[
                          const Icon(Icons.store_mall_directory_outlined, color: MiseColors.muted),
                          const SizedBox(height: 8),
                          Text('No branch assigned', style: MiseTheme.display(size: 20)),
                          const SizedBox(height: 4),
                          const Text(
                            'Ask an owner or manager to assign you to a branch.',
                            textAlign: TextAlign.center,
                            style: TextStyle(fontSize: 12, color: MiseColors.muted),
                          ),
                        ],
                      ),
                    )
                  else
                    ...List<Widget>.generate(branches.length, (index) {
                      final branch = branches[index];
                      final isActive = auth.activeBranch?.id == branch.id;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: MiseCard(
                          padding: const EdgeInsets.all(15),
                          onTap: auth.busy ? null : () => _select(context, index),
                          color: isActive ? MiseColors.sageSoft.withOpacity(0.5) : MiseColors.card,
                          borderColor: isActive ? MiseColors.sage.withOpacity(0.5) : MiseColors.line,
                          child: Row(
                            children: <Widget>[
                              Container(
                                width: 42,
                                height: 42,
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  color: isActive ? MiseColors.sage : MiseColors.bottle,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Text(
                                  branch.code.isEmpty ? '·' : branch.code,
                                  style: MiseTheme.mono(
                                    size: 10,
                                    weight: FontWeight.w600,
                                    color: MiseColors.paper,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: <Widget>[
                                    Text(branch.name, style: MiseTheme.display(size: 20)),
                                    const SizedBox(height: 2),
                                    Text(
                                      branch.address.isEmpty ? 'No address on file' : branch.address,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(fontSize: 10.5, height: 1.4, color: MiseColors.muted),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 8),
                              auth.busy
                                  ? const SizedBox(
                                      width: 16,
                                      height: 16,
                                      child: CircularProgressIndicator(strokeWidth: 2),
                                    )
                                  : Icon(
                                      isActive ? Icons.check_circle : Icons.arrow_forward,
                                      size: 19,
                                      color: isActive ? MiseColors.sage : MiseColors.muted,
                                    ),
                            ],
                          ),
                        ),
                      );
                    }),
                  const SizedBox(height: 12),
                  Center(
                    child: TextButton.icon(
                      onPressed: auth.busy ? null : () => auth.logout(),
                      icon: const Icon(Icons.logout, size: 15),
                      label: const Text('Sign out'),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
