import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../formatters.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../state/cart_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

const Map<String, String> _roleLabels = <String, String>{
  'platform_admin': 'Platform admin',
  'owner': 'Owner',
  'branch_manager': 'Branch manager',
  'cashier': 'Cashier',
  'waiter': 'Waiter',
  'chef': 'Chef',
  'receptionist': 'Receptionist',
  'housekeeping': 'Housekeeping',
  'inventory_staff': 'Inventory staff',
};

class ShiftScreen extends StatefulWidget {
  const ShiftScreen({super.key});

  @override
  State<ShiftScreen> createState() => _ShiftScreenState();
}

class _ShiftScreenState extends State<ShiftScreen> {
  List<AttendanceRecord> _attendance = <AttendanceRecord>[];
  bool _loading = true;
  String? _error;
  bool _checkingIn = false;
  Uint8List? _selfieBytes;
  DateTime? _lastCheckIn;

  @override
  void initState() {
    super.initState();
    _loadAttendance();
  }

  Future<void> _loadAttendance() async {
    final auth = context.read<AuthState>();
    if (!auth.can('staff.attendance.view')) {
      if (_loading) {
        _loading = false;
      } else if (mounted) {
        setState(() => _loading = false);
      }
      return;
    }
    try {
      final branchId = auth.activeBranch?.id;
      final result = await auth.api.get('/staff/attendance${branchId == null ? '' : '?branchId=$branchId'}');
      if (!mounted) return;
      setState(() {
        _attendance = listFrom(result).map((e) => AttendanceRecord.fromJson(asMap(e))).toList();
        _error = null;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.toString();
        _loading = false;
      });
    }
  }

  Future<void> _captureSelfie() async {
    try {
      final picked = await ImagePicker().pickImage(
        source: ImageSource.camera,
        preferredCameraDevice: CameraDevice.front,
        imageQuality: 55,
        maxWidth: 900,
      );
      if (picked == null) return;
      final bytes = await picked.readAsBytes();
      if (!mounted) return;
      setState(() => _selfieBytes = bytes);
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Camera unavailable: $error')),
      );
    }
  }

  Future<void> _checkIn() async {
    final auth = context.read<AuthState>();
    if (_selfieBytes == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Take a selfie before checking in.')),
      );
      return;
    }
    setState(() => _checkingIn = true);
    try {
      final dataUrl = 'data:image/jpeg;base64,${base64Encode(_selfieBytes!)}';
      await auth.api.post('/staff/attendance/check-in', <String, dynamic>{
        'branchId': auth.activeBranch?.id,
        'photoUrl': dataUrl,
        'location': <String, dynamic>{'address': auth.activeBranch?.address ?? 'On premise'},
        'notes': 'Checked in from Mise mobile',
      });
      if (!mounted) return;
      setState(() {
        _lastCheckIn = DateTime.now();
        _selfieBytes = null;
      });
      await _loadAttendance();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Shift check-in recorded')),
      );
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    } finally {
      if (mounted) setState(() => _checkingIn = false);
    }
  }

  Future<void> _switchBranch() async {
    final auth = context.read<AuthState>();
    if (auth.branches.length <= 1) return;
    final chosen = await showModalBottomSheet<Branch>(
      context: context,
      backgroundColor: MiseColors.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (sheetContext) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Text('Switch floor', style: MiseTheme.display(size: 23)),
              const SizedBox(height: 3),
              const Text(
                'Your tables and orders follow the active branch.',
                style: TextStyle(fontSize: 11.5, color: MiseColors.muted),
              ),
              const SizedBox(height: 12),
              ...auth.branches.map(
                (branch) => Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: MiseCard(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                    color: branch.id == auth.activeBranch?.id ? MiseColors.sageSoft : MiseColors.card,
                    borderColor: branch.id == auth.activeBranch?.id ? MiseColors.sage : MiseColors.line,
                    onTap: () => Navigator.of(sheetContext).pop(branch),
                    child: Row(
                      children: <Widget>[
                        Text(branch.code, style: MiseTheme.mono(size: 10, weight: FontWeight.w600)),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Text(branch.name, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                              Text(
                                branch.address,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 9.5, color: MiseColors.muted),
                              ),
                            ],
                          ),
                        ),
                        if (branch.id == auth.activeBranch?.id)
                          const Icon(Icons.check_circle, size: 17, color: MiseColors.sage)
                        else
                          const Icon(Icons.arrow_forward, size: 16, color: MiseColors.muted),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (chosen == null) return;
    final ok = await auth.selectBranch(chosen);
    if (!mounted) return;
    if (!ok) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(auth.error ?? 'Could not switch branch')),
      );
      return;
    }
    await _loadAttendance();
  }

  Future<void> _logout() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        backgroundColor: MiseColors.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text('End the shift?', style: MiseTheme.display(size: 23)),
        content: const Text(
          'You will be signed out on this device. Floor, orders, and cart state are cleared.',
          style: TextStyle(fontSize: 12.5, height: 1.5, color: MiseColors.muted),
        ),
        actions: <Widget>[
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: const Text('Stay')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: MiseColors.oxblood),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Sign out'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    if (!mounted) return;
    context.read<CartState>().clear();
    await context.read<AuthState>().logout();
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    final canAttendance = auth.can('staff.attendance.manage');
    final today = DateTime.now();
    final todayRecords = _attendance.where((record) {
      final punch = record.punchInTime;
      return punch != null && punch.year == today.year && punch.month == today.month && punch.day == today.day;
    }).toList();
    final mine = todayRecords.where((record) => record.staffName == auth.user?.name).toList();
    final checkedIn = mine.isNotEmpty || _lastCheckIn != null;
    final canAttendanceView = auth.can('staff.attendance.view');
    final roleLabel = _roleLabels[auth.scope?.role] ?? titleCase(auth.scope?.role ?? 'staff');

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          color: MiseColors.saffron,
          onRefresh: _loadAttendance,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 110),
            children: <Widget>[
              Row(
                children: <Widget>[
                  const MiseLogo(size: 24),
                  const Spacer(),
                  IconButton(
                    onPressed: _switchBranch,
                    tooltip: 'Switch branch',
                    icon: const Icon(Icons.swap_horiz, size: 21),
                    color: MiseColors.muted,
                  ),
                  MiseAvatar(name: auth.user?.name, size: 34),
                ],
              ),
              const SizedBox(height: 16),
              Text('SHIFT & ATTENDANCE', style: MiseTheme.eyebrow),
              const SizedBox(height: 5),
              Text('On duty', style: MiseTheme.display(size: 30, height: 1)),
              const SizedBox(height: 12),
              MiseCard(
                color: MiseColors.bottle,
                borderColor: MiseColors.bottle,
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Row(
                      children: <Widget>[
                        Container(
                          width: 46,
                          height: 46,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: MiseColors.paper.withOpacity(0.1),
                            shape: BoxShape.circle,
                            border: Border.all(color: MiseColors.paper.withOpacity(0.18)),
                          ),
                          child: Text(
                            initialsOf(auth.user?.name),
                            style: MiseTheme.mono(size: 14, weight: FontWeight.w600, color: MiseColors.paper),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Text(
                                auth.user?.name ?? 'Staff member',
                                style: MiseTheme.display(size: 21, color: MiseColors.paper),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '$roleLabel · ${auth.user?.email ?? ''}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(fontSize: 10, color: MiseColors.paper.withOpacity(0.62)),
                              ),
                            ],
                          ),
                        ),
                        StatusPill(
                          label: checkedIn ? 'checked in' : 'not checked in',
                          tone: checkedIn ? MiseTone.sage : MiseTone.saffron,
                          compact: true,
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(11),
                      decoration: BoxDecoration(
                        color: MiseColors.paper.withOpacity(0.06),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: MiseColors.paper.withOpacity(0.12)),
                      ),
                      child: Row(
                        children: <Widget>[
                          const Icon(Icons.place_outlined, size: 15, color: MiseColors.saffron),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                Text(
                                  '${auth.activeBranch?.name ?? 'No branch'} (${auth.activeBranch?.code ?? '—'})',
                                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: MiseColors.paper),
                                ),
                                Text(
                                  auth.activeBranch?.address ?? 'Branch address unavailable',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(fontSize: 9.5, color: MiseColors.paper.withOpacity(0.55)),
                                ),
                              ],
                            ),
                          ),
                          TextButton(
                            onPressed: _switchBranch,
                            style: TextButton.styleFrom(foregroundColor: MiseColors.saffron),
                            child: const Text('Switch', style: TextStyle(fontSize: 11)),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: <Widget>[
                        Expanded(
                          child: _ShiftStat(
                            value: '${auth.scope?.permissions.length ?? 0}',
                            label: 'Permissions',
                          ),
                        ),
                        Container(width: 1, height: 26, color: MiseColors.paper.withOpacity(0.12)),
                        Expanded(
                          child: _ShiftStat(
                            value: '${todayRecords.length}',
                            label: 'On duty today',
                          ),
                        ),
                        Container(width: 1, height: 26, color: MiseColors.paper.withOpacity(0.12)),
                        Expanded(
                          child: _ShiftStat(
                            value: checkedIn ? 'Live' : 'Pending',
                            label: 'Attendance',
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              MiseCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Row(
                      children: <Widget>[
                        Expanded(child: Text('Selfie check-in', style: MiseTheme.display(size: 20))),
                        if (checkedIn)
                          const StatusPill(label: 'Recorded', tone: MiseTone.sage, compact: true),
                      ],
                    ),
                    const SizedBox(height: 3),
                    const Text(
                      'Attendance needs a clear face photo. It is stored with the branch and punch time.',
                      style: TextStyle(fontSize: 10.5, height: 1.45, color: MiseColors.muted),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: <Widget>[
                        Container(
                          width: 62,
                          height: 62,
                          decoration: BoxDecoration(
                            color: MiseColors.bone,
                            shape: BoxShape.circle,
                            border: Border.all(color: MiseColors.line),
                            image: _selfieBytes == null
                                ? null
                                : DecorationImage(
                                    image: MemoryImage(_selfieBytes!),
                                    fit: BoxFit.cover,
                                  ),
                          ),
                          child: _selfieBytes == null
                              ? const Icon(Icons.camera_front_outlined, color: MiseColors.muted)
                              : null,
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              MiseButton(
                                label: _selfieBytes == null ? 'Take selfie' : 'Retake selfie',
                                icon: Icons.camera_alt_outlined,
                                compact: true,
                                variant: MiseButtonVariant.secondary,
                                onPressed: canAttendance ? _captureSelfie : null,
                              ),
                              const SizedBox(height: 6),
                              MiseButton(
                                label: checkedIn ? 'Check in again' : 'Confirm check-in',
                                icon: Icons.check,
                                compact: true,
                                loading: _checkingIn,
                                onPressed: canAttendance ? _checkIn : null,
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    if (!canAttendance) ...<Widget>[
                      const SizedBox(height: 10),
                      const Text(
                        'Your role cannot record attendance. Ask a manager for staff.attendance.manage.',
                        style: TextStyle(fontSize: 10, color: MiseColors.oxblood),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 16),
              SectionHeading(
                eyebrow: 'Roster',
                title: 'Today on duty',
                trailing: canAttendanceView
                    ? Text(
                        '${todayRecords.length} record${todayRecords.length == 1 ? '' : 's'}',
                        style: const TextStyle(fontSize: 10, color: MiseColors.muted),
                      )
                    : null,
              ),
              const SizedBox(height: 8),
              if (!canAttendanceView)
                MiseCard(
                  padding: const EdgeInsets.all(12),
                  color: MiseColors.bone.withOpacity(0.5),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      const Icon(Icons.lock_outline, size: 15, color: MiseColors.muted),
                      const SizedBox(width: 8),
                      const Expanded(
                        child: Text(
                          'You can check in for your shift, but the full attendance roster needs staff.attendance.view.',
                          style: TextStyle(fontSize: 10.5, height: 1.5, color: MiseColors.muted),
                        ),
                      ),
                    ],
                  ),
                )
              else if (_loading)
                const LoadingList(count: 3, height: 66)
              else if (_error != null)
                ErrorState(message: _error!, onRetry: () => _loadAttendance())
              else if (todayRecords.isEmpty)
                MiseCard(
                  child: EmptyState(
                    icon: Icons.badge_outlined,
                    title: 'No check-ins yet',
                    description: 'The first punch-in of the day will appear here.',
                  ),
                )
              else
                ...todayRecords.map(
                  (record) => Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: MiseCard(
                      padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                      child: Row(
                        children: <Widget>[
                          MiseAvatar(name: record.staffName, size: 36, photoUrl: record.photoUrl),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                Text(
                                  record.staffName.isEmpty ? 'Staff member' : record.staffName,
                                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                                ),
                                Text(
                                  '${_roleLabels[record.staffRole] ?? titleCase(record.staffRole)} · ${record.branchName}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 9.5, color: MiseColors.muted),
                                ),
                              ],
                            ),
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: <Widget>[
                              Text(formatTime(record.punchInTime), style: MiseTheme.mono(size: 11, weight: FontWeight.w600)),
                              Text(
                                record.status == 'ON_DUTY' ? 'On duty' : record.status,
                                style: const TextStyle(fontSize: 8.5, color: MiseColors.sage),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              const SizedBox(height: 18),
              MiseCard(
                padding: EdgeInsets.zero,
                child: Column(
                  children: <Widget>[
                    ListTile(
                      leading: const Icon(Icons.swap_horiz, size: 19, color: MiseColors.inkSoft),
                      title: const Text('Switch branch', style: TextStyle(fontSize: 12.5)),
                      subtitle: Text(
                        auth.activeBranch?.name ?? 'No branch',
                        style: const TextStyle(fontSize: 10, color: MiseColors.muted),
                      ),
                      trailing: const Icon(Icons.chevron_right, size: 18, color: MiseColors.muted),
                      onTap: _switchBranch,
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.sync, size: 19, color: MiseColors.inkSoft),
                      title: const Text('Refresh session', style: TextStyle(fontSize: 12.5)),
                      subtitle: const Text('Reload role and permissions', style: TextStyle(fontSize: 10, color: MiseColors.muted)),
                      trailing: const Icon(Icons.chevron_right, size: 18, color: MiseColors.muted),
                      onTap: auth.refreshSession,
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.logout, size: 19, color: MiseColors.oxblood),
                      title: const Text(
                        'End shift & sign out',
                        style: TextStyle(fontSize: 12.5, color: MiseColors.oxblood, fontWeight: FontWeight.w600),
                      ),
                      onTap: _logout,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ShiftStat extends StatelessWidget {
  const _ShiftStat({required this.value, required this.label});

  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: MiseTheme.display(size: 19, color: MiseColors.paper),
          ),
          Text(
            label.toUpperCase(),
            style: TextStyle(fontSize: 7.5, letterSpacing: 0.8, color: MiseColors.paper.withOpacity(0.45)),
          ),
        ],
      ),
    );
  }
}
