import 'package:flutter/material.dart';

abstract final class AquariumTheme {
  static const water = Color(0xff173c36);
  static const surface = Color(0xff102d2a);
  static const text = Color(0xfff5ecdc);
  static const muted = Color(0xffcec6b7);
  static const gold = Color(0xffe4bd7b);

  static ThemeData get data => ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    scaffoldBackgroundColor: water,
    colorScheme: const ColorScheme.dark(
      primary: gold, onPrimary: surface, surface: surface, onSurface: text,
      secondary: muted, onSecondary: surface,
    ),
    textTheme: const TextTheme(
      headlineMedium: TextStyle(fontSize: 30, fontWeight: FontWeight.w400, height: 1.35, color: text),
      titleLarge: TextStyle(fontSize: 23, fontWeight: FontWeight.w500, color: text),
      titleMedium: TextStyle(fontSize: 17, fontWeight: FontWeight.w500, color: text),
      bodyMedium: TextStyle(fontSize: 14, height: 1.5, color: muted),
      labelLarge: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: text),
    ),
    iconTheme: const IconThemeData(color: text, size: 22),
    snackBarTheme: const SnackBarThemeData(
      backgroundColor: surface, contentTextStyle: TextStyle(color: text),
      behavior: SnackBarBehavior.floating,
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: surface, modalBackgroundColor: surface,
      showDragHandle: true,
    ),
  );
}
