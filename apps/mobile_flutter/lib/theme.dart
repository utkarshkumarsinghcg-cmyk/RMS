import 'package:flutter/material.dart';

/// The Mise palette: paper, ink, bottle green, saffron, oxblood, sage.
class MiseColors {
  MiseColors._();

  static const Color ink = Color(0xFF16211C);
  static const Color inkSoft = Color(0xFF3C4A43);
  static const Color bottle = Color(0xFF13251F);
  static const Color cellar = Color(0xFF1C332B);
  static const Color paper = Color(0xFFFBF9F3);
  static const Color card = Color(0xFFFFFDF8);
  static const Color bone = Color(0xFFF2EFE6);
  static const Color line = Color(0xFFDFDACD);
  static const Color lineStrong = Color(0xFFC9C2B1);
  static const Color saffron = Color(0xFFC6861F);
  static const Color saffronSoft = Color(0xFFF3E3C3);
  static const Color oxblood = Color(0xFF7C2A2E);
  static const Color sage = Color(0xFF5C7250);
  static const Color sageSoft = Color(0xFFE6EDE0);
  static const Color amberSoft = Color(0xFFF6E7C8);
  static const Color redSoft = Color(0xFFF6E3E1);
  static const Color blueSoft = Color(0xFFE3E9EE);
  static const Color blueInk = Color(0xFF33546B);
  static const Color muted = Color(0xFF6E756D);
}

class MiseTheme {
  MiseTheme._();

  static ThemeData light() {
    final base = ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      colorScheme: const ColorScheme.light(
        primary: MiseColors.bottle,
        onPrimary: MiseColors.paper,
        secondary: MiseColors.saffron,
        onSecondary: Color(0xFF20180A),
        surface: MiseColors.paper,
        onSurface: MiseColors.ink,
        error: MiseColors.oxblood,
        onError: MiseColors.paper,
        outline: MiseColors.line,
      ),
      scaffoldBackgroundColor: MiseColors.paper,
      splashFactory: InkSparkle.splashFactory,
    );

    final text = base.textTheme.apply(
      bodyColor: MiseColors.ink,
      displayColor: MiseColors.ink,
    );

    return base.copyWith(
      textTheme: text.copyWith(
        displayLarge: display(size: 48, height: 1.0),
        displayMedium: display(size: 40, height: 1.02),
        displaySmall: display(size: 34, height: 1.05),
        headlineLarge: display(size: 30, height: 1.05),
        headlineMedium: display(size: 26, height: 1.08),
        headlineSmall: display(size: 22, height: 1.1),
        titleLarge: display(size: 19, height: 1.15),
        titleMedium: const TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w600,
          color: MiseColors.ink,
        ),
        titleSmall: const TextStyle(
          fontSize: 12.5,
          fontWeight: FontWeight.w600,
          color: MiseColors.ink,
        ),
        bodyLarge: const TextStyle(fontSize: 15, height: 1.5, color: MiseColors.ink),
        bodyMedium: const TextStyle(fontSize: 13.5, height: 1.5, color: MiseColors.inkSoft),
        bodySmall: const TextStyle(fontSize: 12, height: 1.45, color: MiseColors.muted),
        labelLarge: const TextStyle(
          fontSize: 13,
          fontWeight: FontWeight.w600,
          letterSpacing: 0.1,
        ),
        labelMedium: const TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w600,
          letterSpacing: 0.4,
          color: MiseColors.muted,
        ),
        labelSmall: const TextStyle(
          fontSize: 9.5,
          fontWeight: FontWeight.w600,
          letterSpacing: 1.2,
          color: MiseColors.muted,
        ),
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: MiseColors.paper,
        foregroundColor: MiseColors.ink,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          fontFamily: 'serif',
          fontSize: 22,
          fontWeight: FontWeight.w500,
          letterSpacing: -0.4,
          color: MiseColors.ink,
        ),
      ),
      dividerTheme: const DividerThemeData(
        color: MiseColors.line,
        thickness: 1,
        space: 1,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: MiseColors.card,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        hintStyle: const TextStyle(fontSize: 13.5, color: MiseColors.muted),
        labelStyle: const TextStyle(fontSize: 12.5, color: MiseColors.muted),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: MiseColors.line),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: MiseColors.line),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: MiseColors.saffron, width: 1.4),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: MiseColors.oxblood),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: MiseColors.oxblood, width: 1.4),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: MiseColors.bottle,
          foregroundColor: MiseColors.paper,
          minimumSize: const Size(48, 50),
          padding: const EdgeInsets.symmetric(horizontal: 18),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: MiseColors.ink,
          minimumSize: const Size(48, 48),
          side: const BorderSide(color: MiseColors.line),
          backgroundColor: MiseColors.card,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          textStyle: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: MiseColors.ink,
          minimumSize: const Size(44, 44),
          textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        height: 68,
        backgroundColor: MiseColors.card,
        surfaceTintColor: Colors.transparent,
        indicatorColor: MiseColors.sageSoft,
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 10.5,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? MiseColors.ink : MiseColors.muted,
          );
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return IconThemeData(
            size: 22,
            color: selected ? MiseColors.bottle : MiseColors.muted,
          );
        }),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: MiseColors.ink,
        contentTextStyle: const TextStyle(color: MiseColors.paper, fontSize: 13),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    );
  }

  /// Editorial serif used for headlines, table numbers, and money.
  static TextStyle display({
    double size = 32,
    Color color = MiseColors.ink,
    FontWeight weight = FontWeight.w500,
    FontStyle style = FontStyle.normal,
    double height = 1.05,
    double letterSpacing = -0.6,
  }) {
    return TextStyle(
      fontFamily: 'serif',
      fontSize: size,
      fontWeight: weight,
      fontStyle: style,
      color: color,
      height: height,
      letterSpacing: letterSpacing,
    );
  }

  /// Tabular monospace for timers, ticket numbers, and totals.
  static TextStyle mono({
    double size = 12,
    Color color = MiseColors.ink,
    FontWeight weight = FontWeight.w500,
    double letterSpacing = 0,
  }) {
    return TextStyle(
      fontFamily: 'monospace',
      fontSize: size,
      fontWeight: weight,
      color: color,
      letterSpacing: letterSpacing,
      fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
    );
  }

  static const TextStyle eyebrow = TextStyle(
    fontSize: 9.5,
    letterSpacing: 1.5,
    fontWeight: FontWeight.w700,
    color: MiseColors.muted,
  );

  static List<BoxShadow> get lift => const <BoxShadow>[
        BoxShadow(color: Color(0x0A16211C), offset: Offset(0, 1), blurRadius: 0),
        BoxShadow(color: Color(0x1416211C), offset: Offset(0, 12), blurRadius: 28, spreadRadius: -20),
      ];
}
