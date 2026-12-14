import 'package:flutter_test/flutter_test.dart';
import 'package:mise_mobile/formatters.dart';

void main() {
  group('formatPaise', () {
    test('groups Indian rupees', () {
      expect(formatPaise(450050), '₹4,500.50');
      expect(formatPaise(12500000), '₹1,25,000');
      expect(formatPaise(99900), '₹999');
    });

    test('handles zero and negatives', () {
      expect(formatPaise(0), '₹0');
      expect(formatPaise(-2500), '−₹25');
    });

    test('honours other currencies', () {
      expect(formatPaise(129900, currency: 'USD'), r'$1,299');
    });
  });

  group('formatDuration', () {
    test('renders minutes and seconds', () {
      expect(formatDuration(0), '0:00');
      expect(formatDuration(75), '1:15');
      expect(formatDuration(3725), '1:02:05');
    });
  });

  group('titleCase', () {
    test('humanises status values', () {
      expect(titleCase('bill_requested'), 'Bill Requested');
      expect(titleCase('ready'), 'Ready');
    });
  });
}
