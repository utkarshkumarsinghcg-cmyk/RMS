// Formatting helpers shared by every Mise screen.

const Map<String, String> _currencySymbols = <String, String>{
  'INR': '₹',
  'USD': r'$',
  'EUR': '€',
  'GBP': '£',
  'AED': 'AED ',
  'SGD': r'S$',
  'AUD': r'A$',
  'CAD': r'C$',
};

String currencySymbol(String currency) => _currencySymbols[currency] ?? '$currency ';

String _groupIndian(String digits) {
  if (digits.length <= 3) return digits;
  final lastThree = digits.substring(digits.length - 3);
  var rest = digits.substring(0, digits.length - 3);
  final chunks = <String>[];
  while (rest.length > 2) {
    chunks.insert(0, rest.substring(rest.length - 2));
    rest = rest.substring(0, rest.length - 2);
  }
  if (rest.isNotEmpty) chunks.insert(0, rest);
  return '${chunks.join(',')},$lastThree';
}

String _groupWestern(String digits) {
  final buffer = StringBuffer();
  for (var index = 0; index < digits.length; index++) {
    if (index > 0 && (digits.length - index) % 3 == 0) buffer.write(',');
    buffer.write(digits[index]);
  }
  return buffer.toString();
}

/// Formats integer paise as money. `paise = 450050` renders `₹4,500.50`.
String formatPaise(
  int paise, {
  String currency = 'INR',
  bool showZeroDecimals = false,
}) {
  final safe = paise;
  final negative = safe < 0;
  final absolute = safe.abs();
  final whole = absolute ~/ 100;
  final fraction = absolute % 100;
  final grouped = currency == 'INR'
      ? _groupIndian(whole.toString())
      : _groupWestern(whole.toString());
  final decimals = (!showZeroDecimals && fraction == 0)
      ? ''
      : '.${fraction.toString().padLeft(2, '0')}';
  return '${negative ? '−' : ''}${currencySymbol(currency)}$grouped$decimals';
}

String two(int value) => value.toString().padLeft(2, '0');

String formatShortDate(DateTime? date) {
  if (date == null) return '—';
  const months = <String>[
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return '${two(date.day)} ${months[date.month - 1]}';
}

String formatDate(DateTime? date) {
  if (date == null) return '—';
  return '${formatShortDate(date)} ${date.year}';
}

String formatTime(DateTime? date) {
  if (date == null) return '—';
  final hour = date.hour % 12 == 0 ? 12 : date.hour % 12;
  final suffix = date.hour >= 12 ? 'pm' : 'am';
  return '$hour:${two(date.minute)} $suffix';
}

String formatDateTime(DateTime? date) {
  if (date == null) return '—';
  return '${formatShortDate(date)} · ${formatTime(date)}';
}

String relativeTime(DateTime? date) {
  if (date == null) return '—';
  final seconds = DateTime.now().difference(date).inSeconds;
  if (seconds < 10) return 'just now';
  if (seconds < 60) return '${seconds}s ago';
  if (seconds < 3600) return '${seconds ~/ 60}m ago';
  if (seconds < 86400) return '${seconds ~/ 3600}h ago';
  if (seconds < 604800) return '${seconds ~/ 86400}d ago';
  return formatShortDate(date);
}

int elapsedSeconds(DateTime? date) {
  if (date == null) return 0;
  final value = DateTime.now().difference(date).inSeconds;
  return value < 0 ? 0 : value;
}

String formatDuration(int totalSeconds) {
  final seconds = totalSeconds < 0 ? 0 : totalSeconds;
  final hours = seconds ~/ 3600;
  final minutes = (seconds % 3600) ~/ 60;
  final remainder = seconds % 60;
  if (hours > 0) return '$hours:${two(minutes)}:${two(remainder)}';
  return '$minutes:${two(remainder)}';
}

String titleCase(String value) {
  if (value.isEmpty) return '—';
  return value
      .replaceAll('_', ' ')
      .split(' ')
      .where((word) => word.isNotEmpty)
      .map((word) => '${word[0].toUpperCase()}${word.substring(1)}')
      .join(' ');
}

String initialsOf(String? name) {
  final clean = (name ?? '').trim();
  if (clean.isEmpty) return '·';
  final parts = clean.split(RegExp(r'\s+')).where((part) => part.isNotEmpty).toList();
  if (parts.isEmpty) return '·';
  if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
  return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
}

String todayKey(DateTime date) => '${date.year}-${two(date.month)}-${two(date.day)}';

String dateKey(DateTime? date) => date == null ? '' : todayKey(date);
