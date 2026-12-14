import 'dart:convert';

import 'package:flutter/material.dart';

import '../formatters.dart';
import '../theme.dart';

enum MiseTone { sage, saffron, oxblood, blue, neutral, ink }

class MiseToneColors {
  const MiseToneColors(this.background, this.foreground, this.border);

  final Color background;
  final Color foreground;
  final Color border;

  static MiseToneColors of(MiseTone tone) {
    switch (tone) {
      case MiseTone.sage:
        return const MiseToneColors(MiseColors.sageSoft, Color(0xFF3D5233), Color(0xFFCFDCC5));
      case MiseTone.saffron:
        return const MiseToneColors(MiseColors.saffronSoft, Color(0xFF6B4710), Color(0xFFE3C68C));
      case MiseTone.oxblood:
        return const MiseToneColors(MiseColors.redSoft, Color(0xFF6E2427), Color(0xFFE6C2BE));
      case MiseTone.blue:
        return const MiseToneColors(MiseColors.blueSoft, MiseColors.blueInk, Color(0xFFC9D7E0));
      case MiseTone.ink:
        return const MiseToneColors(MiseColors.ink, MiseColors.paper, MiseColors.ink);
      case MiseTone.neutral:
        return const MiseToneColors(MiseColors.bone, MiseColors.inkSoft, MiseColors.line);
    }
  }
}

MiseTone toneForStatus(String status) {
  switch (status) {
    case 'free':
    case 'available':
    case 'ready':
    case 'served':
    case 'paid':
    case 'completed':
    case 'verified':
    case 'active':
    case 'checked_in':
    case 'on_duty':
      return MiseTone.sage;
    case 'occupied':
    case 'preparing':
    case 'pending':
    case 'partially_paid':
    case 'in_progress':
    case 'invited':
      return MiseTone.saffron;
    case 'bill_requested':
    case 'cancelled':
    case 'refunded':
    case 'dirty':
    case 'no_show':
    case 'suspended':
    case 'cleaning':
      return MiseTone.oxblood;
    case 'reserved':
    case 'placed':
    case 'accepted':
      return MiseTone.blue;
    case 'out_of_order':
    case 'closed':
    case 'checked_out':
    case 'voided':
      return MiseTone.neutral;
    default:
      return MiseTone.neutral;
  }
}

class StatusPill extends StatelessWidget {
  const StatusPill({
    super.key,
    required this.label,
    this.tone = MiseTone.neutral,
    this.dot = true,
    this.compact = false,
  });

  final String label;
  final MiseTone tone;
  final bool dot;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final colors = MiseToneColors.of(tone);
    return Container(
      padding: EdgeInsets.symmetric(horizontal: compact ? 7 : 9, vertical: compact ? 3 : 4),
      decoration: BoxDecoration(
        color: colors.background,
        borderRadius: BorderRadius.circular(99),
        border: Border.all(color: colors.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (dot) ...<Widget>[
            Container(
              width: 5,
              height: 5,
              decoration: BoxDecoration(color: colors.foreground, shape: BoxShape.circle),
            ),
            const SizedBox(width: 5),
          ],
          Text(
            label,
            style: TextStyle(
              fontSize: compact ? 9.5 : 10.5,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.3,
              color: colors.foreground,
            ),
          ),
        ],
      ),
    );
  }
}

class MiseMark extends StatelessWidget {
  const MiseMark({super.key, this.size = 28, this.color = MiseColors.bottle, this.accent = MiseColors.saffron});

  final double size;
  final Color color;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      size: Size.square(size),
      painter: _MarkPainter(color: color, accent: accent),
    );
  }
}

class _MarkPainter extends CustomPainter {
  const _MarkPainter({required this.color, required this.accent});

  final Color color;
  final Color accent;

  @override
  void paint(Canvas canvas, Size size) {
    final unit = size.width / 40;
    final dot = Paint()..color = color..style = PaintingStyle.fill;
    final ring = Paint()
      ..color = accent
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.1 * unit;
    final accentDot = Paint()..color = accent..style = PaintingStyle.fill;

    for (var row = 0; row < 3; row++) {
      for (var column = 0; column < 3; column++) {
        final center = Offset((8 + column * 12) * unit, (8 + row * 12) * unit);
        if (row == 0 && column == 2) {
          canvas.drawCircle(center, 2.1 * unit, accentDot);
          canvas.drawCircle(center, 5 * unit, ring);
        } else {
          canvas.drawCircle(center, 3 * unit, dot);
        }
      }
    }
  }

  @override
  bool shouldRepaint(covariant _MarkPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.accent != accent;
}

class MiseLogo extends StatelessWidget {
  const MiseLogo({super.key, this.size = 26, this.light = false});

  final double size;
  final bool light;

  @override
  Widget build(BuildContext context) {
    final color = light ? MiseColors.paper : MiseColors.bottle;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        MiseMark(size: size, color: color),
        const SizedBox(width: 9),
        Text(
          'Mise',
          style: MiseTheme.display(size: size * 0.92, color: color, letterSpacing: -1.0),
        ),
      ],
    );
  }
}

class MiseCard extends StatelessWidget {
  const MiseCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(14),
    this.onTap,
    this.color = MiseColors.card,
    this.borderColor = MiseColors.line,
    this.radius = 14,
    this.margin,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  final Color color;
  final Color borderColor;
  final double radius;
  final EdgeInsetsGeometry? margin;

  @override
  Widget build(BuildContext context) {
    final box = Container(
      margin: margin,
      padding: padding,
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: borderColor),
      ),
      child: child,
    );
    if (onTap == null) return box;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(radius),
        onTap: onTap,
        child: box,
      ),
    );
  }
}

class SectionHeading extends StatelessWidget {
  const SectionHeading({
    super.key,
    required this.title,
    this.eyebrow,
    this.trailing,
    this.padding = EdgeInsets.zero,
  });

  final String title;
  final String? eyebrow;
  final Widget? trailing;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: padding,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: <Widget>[
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                if (eyebrow != null) ...<Widget>[
                  Text(eyebrow!.toUpperCase(), style: MiseTheme.eyebrow),
                  const SizedBox(height: 3),
                ],
                Text(title, style: MiseTheme.display(size: 21, height: 1.1)),
              ],
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

enum MiseButtonVariant { primary, secondary, ghost, danger, saffron }

class MiseButton extends StatelessWidget {
  const MiseButton({
    super.key,
    required this.label,
    this.onPressed,
    this.loading = false,
    this.icon,
    this.variant = MiseButtonVariant.primary,
    this.expand = false,
    this.compact = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool loading;
  final IconData? icon;
  final MiseButtonVariant variant;
  final bool expand;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final child = loading
        ? SizedBox(
            width: 17,
            height: 17,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              color: variant == MiseButtonVariant.secondary || variant == MiseButtonVariant.ghost
                  ? MiseColors.ink
                  : MiseColors.paper,
            ),
          )
        : Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              if (icon != null) ...<Widget>[
                Icon(icon, size: compact ? 15 : 17),
                const SizedBox(width: 7),
              ],
              Text(label),
            ],
          );

    final handler = loading ? null : onPressed;

    final base = switch (variant) {
      MiseButtonVariant.primary => FilledButton(onPressed: handler, child: child),
      MiseButtonVariant.secondary => OutlinedButton(onPressed: handler, child: child),
      MiseButtonVariant.ghost => TextButton(onPressed: handler, child: child),
      MiseButtonVariant.danger => FilledButton(
          style: FilledButton.styleFrom(backgroundColor: MiseColors.oxblood, foregroundColor: MiseColors.paper),
          onPressed: handler,
          child: child,
        ),
      MiseButtonVariant.saffron => FilledButton(
          style: FilledButton.styleFrom(
            backgroundColor: MiseColors.saffron,
            foregroundColor: const Color(0xFF20180A),
          ),
          onPressed: handler,
          child: child,
        ),
    };

    final button = compact ? SizedBox(height: 40, child: base) : base;
    return expand ? SizedBox(width: double.infinity, child: button) : button;
  }
}

class KpiTile extends StatelessWidget {
  const KpiTile({
    super.key,
    required this.label,
    required this.value,
    this.sub,
    this.tone,
  });

  final String label;
  final String value;
  final String? sub;
  final Color? tone;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Text(label.toUpperCase(), style: MiseTheme.eyebrow),
        const SizedBox(height: 4),
        Text(
          value,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: MiseTheme.display(size: 24, color: tone ?? MiseColors.ink, letterSpacing: -0.8),
        ),
        if (sub != null) ...<Widget>[
          const SizedBox(height: 2),
          Text(sub!, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 10, color: MiseColors.muted)),
        ],
      ],
    );
  }
}

class MiseAvatar extends StatelessWidget {
  const MiseAvatar({super.key, this.name, this.size = 38, this.photoUrl});

  final String? name;
  final double size;
  final String? photoUrl;

  @override
  Widget build(BuildContext context) {
    final url = photoUrl;
    if (url != null && url.startsWith('data:image')) {
      final comma = url.indexOf(',');
      if (comma != -1) {
        try {
          final bytes = base64Decode(url.substring(comma + 1));
          return ClipOval(
            child: Image.memory(
              bytes,
              width: size,
              height: size,
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => _initials(),
            ),
          );
        } catch (_) {
          // Fall through to initials if the data URL is malformed.
        }
      }
    }
    if (url != null && url.isNotEmpty) {
      return ClipOval(
        child: Image.network(
          url,
          width: size,
          height: size,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => _initials(),
        ),
      );
    }
    return _initials();
  }

  Widget _initials() {
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: MiseColors.bone,
        shape: BoxShape.circle,
        border: Border.all(color: MiseColors.line),
      ),
      child: Text(
        initialsOf(name),
        style: MiseTheme.mono(size: size * 0.34, weight: FontWeight.w600, color: MiseColors.inkSoft),
      ),
    );
  }
}

class VegMark extends StatelessWidget {
  const VegMark({super.key, required this.isVeg});

  final bool isVeg;

  @override
  Widget build(BuildContext context) {
    final color = isVeg ? MiseColors.sage : MiseColors.oxblood;
    return Container(
      width: 12,
      height: 12,
      alignment: Alignment.center,
      decoration: BoxDecoration(border: Border.all(color: color), borderRadius: BorderRadius.circular(2)),
      child: Container(width: 5, height: 5, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
    );
  }
}

class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.title,
    this.description,
    this.icon = Icons.inbox_outlined,
    this.action,
  });

  final String title;
  final String? description;
  final IconData icon;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 40),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Container(
            width: 48,
            height: 48,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: MiseColors.bone,
              shape: BoxShape.circle,
              border: Border.all(color: MiseColors.line),
            ),
            child: Icon(icon, size: 22, color: MiseColors.muted),
          ),
          const SizedBox(height: 12),
          Text(title, textAlign: TextAlign.center, style: MiseTheme.display(size: 20)),
          if (description != null) ...<Widget>[
            const SizedBox(height: 5),
            Text(
              description!,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 12.5, height: 1.5, color: MiseColors.muted),
            ),
          ],
          if (action != null) ...<Widget>[const SizedBox(height: 16), action!],
        ],
      ),
    );
  }
}

class ErrorState extends StatelessWidget {
  const ErrorState({super.key, required this.message, this.onRetry});

  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: MiseColors.redSoft.withOpacity(0.55),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE6C2BE)),
      ),
      child: Column(
        children: <Widget>[
          const Icon(Icons.cloud_off_outlined, size: 22, color: MiseColors.oxblood),
          const SizedBox(height: 8),
          const Text(
            'Could not load this view',
            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF6E2427)),
          ),
          const SizedBox(height: 3),
          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 12, height: 1.45, color: Color(0xFF6E2427)),
          ),
          if (onRetry != null) ...<Widget>[
            const SizedBox(height: 12),
            MiseButton(label: 'Try again', variant: MiseButtonVariant.secondary, compact: true, onPressed: onRetry),
          ],
        ],
      ),
    );
  }
}

class LoadingList extends StatelessWidget {
  const LoadingList({super.key, this.count = 5, this.height = 78});

  final int count;
  final double height;

  @override
  Widget build(BuildContext context) {
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemCount: count,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (_, __) => Container(
        height: height,
        decoration: BoxDecoration(
          color: MiseColors.bone,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: MiseColors.line.withOpacity(0.6)),
        ),
      ),
    );
  }
}

class MiseDivider extends StatelessWidget {
  const MiseDivider({super.key, this.label});

  final String? label;

  @override
  Widget build(BuildContext context) {
    if (label == null) return const Divider(height: 1, color: MiseColors.line);
    return Row(
      children: <Widget>[
        const Expanded(child: Divider(color: MiseColors.line)),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10),
          child: Text(label!.toUpperCase(), style: MiseTheme.eyebrow),
        ),
        const Expanded(child: Divider(color: MiseColors.line)),
      ],
    );
  }
}
