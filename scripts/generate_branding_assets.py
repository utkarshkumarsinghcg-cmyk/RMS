import math
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

def create_brand_logo(size=(1024, 1024), transparent=False, is_adaptive=False):
    width, height = size
    img = Image.new('RGBA', size, (0, 0, 0, 0) if (transparent or is_adaptive) else (15, 23, 42, 255))
    draw = ImageDraw.Draw(img)

    cx, cy = width // 2, height // 2

    # If full icon, draw rich background squircle / rounded rect with gradient
    if not is_adaptive and not transparent:
        # Background subtle gradient
        for y in range(height):
            ratio = y / height
            r = int(10 + ratio * 12)
            g = int(15 + ratio * 18)
            b = int(28 + ratio * 28)
            draw.line([(0, y), (width, y)], fill=(r, g, b, 255))

        # Glowing outer ambient ring
        glow_radius = int(width * 0.42)
        glow_layer = Image.new('RGBA', size, (0, 0, 0, 0))
        glow_draw = ImageDraw.Draw(glow_layer)
        glow_draw.ellipse(
            [(cx - glow_radius, cy - glow_radius), (cx + glow_radius, cy + glow_radius)],
            fill=(2, 132, 199, 45)
        )
        glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(radius=int(width * 0.08)))
        img = Image.alpha_composite(img, glow_layer)
        draw = ImageDraw.Draw(img)

    # Core Shield Emblem (Squircle / Hex / Rounded Rect)
    emblem_w = int(width * 0.68) if is_adaptive else int(width * 0.74)
    emblem_h = emblem_w
    rx0, ry0 = cx - emblem_w // 2, cy - emblem_h // 2
    rx1, ry1 = cx + emblem_w // 2, cy + emblem_h // 2
    corner_r = int(emblem_w * 0.24)

    # Draw emblem base
    emblem_layer = Image.new('RGBA', size, (0, 0, 0, 0))
    emblem_draw = ImageDraw.Draw(emblem_layer)

    # Outer border ring with subtle cyan accent
    emblem_draw.rounded_rectangle([(rx0 - 6, ry0 - 6), (rx1 + 6, ry1 + 6)], radius=corner_r + 4, fill=(56, 189, 248, 120))
    # Inner dark navy shield
    emblem_draw.rounded_rectangle([(rx0, ry0), (rx1, ry1)], radius=corner_r, fill=(15, 23, 42, 245))

    # Inner subtle rim gradient
    inner_margin = 12
    emblem_draw.rounded_rectangle([(rx0 + inner_margin, ry0 + inner_margin), (rx1 - inner_margin, ry1 - inner_margin)],
                                  radius=corner_r - 6, outline=(2, 132, 199, 180), width=4)

    img = Image.alpha_composite(img, emblem_layer)
    draw = ImageDraw.Draw(img)

    # Draw Culinary Cloche & Spark / Fork Knife Motifs
    scale = width / 1024.0

    # Cloche Dome Center
    cloche_cy = cy - int(65 * scale)
    cloche_r = int(140 * scale)

    # Cloche handle knob at top
    knob_r = int(16 * scale)
    knob_cy = cloche_cy - cloche_r - int(24 * scale)
    draw.ellipse([(cx - knob_r, knob_cy - knob_r), (cx + knob_r, knob_cy + knob_r)], fill=(245, 158, 11, 255))
    draw.rectangle([(cx - int(4 * scale), knob_cy), (cx + int(4 * scale), cloche_cy - cloche_r)], fill=(245, 158, 11, 255))

    # Cloche Dome (Arc/Pie)
    dome_box = [(cx - cloche_r, cloche_cy - cloche_r), (cx + cloche_r, cloche_cy + cloche_r)]
    draw.pieslice(dome_box, start=180, end=360, fill=(2, 132, 199, 240), outline=(56, 189, 248, 255), width=int(5 * scale))

    # Cloche base tray platter
    platter_w = int(320 * scale)
    platter_h = int(18 * scale)
    platter_y = cloche_cy
    draw.rounded_rectangle(
        [(cx - platter_w // 2, platter_y), (cx + platter_w // 2, platter_y + platter_h)],
        radius=int(8 * scale),
        fill=(245, 158, 11, 255),
        outline=(251, 191, 36, 255),
        width=int(2 * scale)
    )

    # Chef star / Sparkles above cloche
    for star_x, star_y, star_sz in [
        (cx - int(180 * scale), cloche_cy - int(80 * scale), int(10 * scale)),
        (cx + int(180 * scale), cloche_cy - int(80 * scale), int(10 * scale)),
        (cx - int(120 * scale), cloche_cy - int(170 * scale), int(7 * scale)),
        (cx + int(120 * scale), cloche_cy - int(170 * scale), int(7 * scale)),
    ]:
        draw.ellipse([(star_x - star_sz, star_y - star_sz), (star_x + star_sz, star_y + star_sz)], fill=(251, 191, 36, 220))

    # Stylized "RMS" Monogram
    # Try loading a clean font, or draw geometric monogram
    text_y = cy + int(70 * scale)
    
    font_large = None
    font_small = None
    try:
        # Standard Windows fonts
        font_large = ImageFont.truetype("arialbd.ttf", int(140 * scale))
        font_small = ImageFont.truetype("arialbd.ttf", int(30 * scale))
    except Exception:
        pass

    if font_large:
        # RMS text
        rms_text = "RMS"
        bbox = draw.textbbox((0, 0), rms_text, font=font_large)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        tx = cx - tw // 2
        ty = text_y

        # Text glow / shadow
        draw.text((tx + 2, ty + 4), rms_text, fill=(0, 0, 0, 180), font=font_large)
        draw.text((tx, ty), rms_text, fill=(248, 250, 252, 255), font=font_large)

        # Subtitle tag
        sub_text = "RESTAURANT SUITE"
        s_bbox = draw.textbbox((0, 0), sub_text, font=font_small)
        stw = s_bbox[2] - s_bbox[0]
        stx = cx - stw // 2
        sty = ty + th + int(24 * scale)

        # Underline bar / badge
        badge_pad_x = int(24 * scale)
        badge_pad_y = int(8 * scale)
        draw.rounded_rectangle(
            [(stx - badge_pad_x, sty - badge_pad_y), (stx + stw + badge_pad_x, sty + s_bbox[3] - s_bbox[1] + badge_pad_y)],
            radius=int(6 * scale),
            fill=(2, 132, 199, 50),
            outline=(56, 189, 248, 120),
            width=int(2 * scale)
        )
        draw.text((stx, sty), sub_text, fill=(56, 189, 248, 240), font=font_small)
    else:
        # Fallback geometric text
        draw.text((cx - int(100 * scale), text_y), "RMS", fill=(255, 255, 255, 255))

    return img

def create_splash_screen(size=(1242, 2436)):
    width, height = size
    img = Image.new('RGBA', size, (15, 23, 42, 255))
    draw = ImageDraw.Draw(img)

    # Vertical gradient
    for y in range(height):
        ratio = y / height
        r = int(10 + math.sin(ratio * math.pi) * 8)
        g = int(15 + math.sin(ratio * math.pi) * 12)
        b = int(26 + math.sin(ratio * math.pi) * 20)
        draw.line([(0, y), (width, y)], fill=(r, g, b, 255))

    # Center Logo
    logo = create_brand_logo(size=(640, 640), transparent=True)
    cx, cy = width // 2, height // 2 - 120
    img.paste(logo, (cx - 320, cy - 320), logo)

    # Modern Subtitle & Tagline
    draw = ImageDraw.Draw(img)
    try:
        font_title = ImageFont.truetype("arialbd.ttf", 46)
        font_sub = ImageFont.truetype("arial.ttf", 28)
        font_footer = ImageFont.truetype("arial.ttf", 24)

        t1 = "ENTERPRISE RESTAURANT SYSTEM"
        bb1 = draw.textbbox((0, 0), t1, font=font_title)
        draw.text((width // 2 - (bb1[2] - bb1[0]) // 2, cy + 340), t1, fill=(248, 250, 252, 240), font=font_title)

        t2 = "Realtime Floor · KDS Dispatch · Table Ordering"
        bb2 = draw.textbbox((0, 0), t2, font=font_sub)
        draw.text((width // 2 - (bb2[2] - bb2[0]) // 2, cy + 410), t2, fill=(148, 163, 184, 200), font=font_sub)

        # Footer
        tf = "Powered by RMS Monorepo · v1.0.0"
        bbf = draw.textbbox((0, 0), tf, font=font_footer)
        draw.text((width // 2 - (bbf[2] - bbf[0]) // 2, height - 120), tf, fill=(100, 116, 139, 180), font=font_footer)
    except Exception:
        pass

    return img

def create_svg_logo(output_path):
    svg_content = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F172A" />
      <stop offset="50%" stop-color="#1E293B" />
      <stop offset="100%" stop-color="#090D16" />
    </linearGradient>
    <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8" />
      <stop offset="100%" stop-color="#0284C7" />
    </linearGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FBBF24" />
      <stop offset="100%" stop-color="#F59E0B" />
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="12" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <!-- Ambient Outer Glow -->
  <circle cx="256" cy="256" r="230" fill="#0284C7" opacity="0.15" filter="url(#glow)" />

  <!-- Shield Squircle Base -->
  <rect x="36" y="36" width="440" height="440" rx="110" fill="url(#bgGrad)" stroke="#38BDF8" stroke-width="4" stroke-opacity="0.3" />
  <rect x="52" y="52" width="408" height="408" rx="96" fill="none" stroke="url(#accentGrad)" stroke-width="2" stroke-opacity="0.4" />

  <!-- Cloche Handle -->
  <circle cx="256" cy="140" r="14" fill="url(#goldGrad)" />
  <rect x="252" y="146" width="8" height="18" rx="4" fill="url(#goldGrad)" />

  <!-- Cloche Dome -->
  <path d="M 156 220 A 100 100 0 0 1 356 220 Z" fill="url(#accentGrad)" opacity="0.95" stroke="#7DD3FC" stroke-width="3" />
  
  <!-- Cloche Base Tray -->
  <rect x="136" y="220" width="240" height="14" rx="7" fill="url(#goldGrad)" />

  <!-- Culinary Sparkles -->
  <circle cx="150" cy="165" r="5" fill="#FBBF24" opacity="0.9" />
  <circle cx="362" cy="165" r="5" fill="#FBBF24" opacity="0.9" />
  <circle cx="205" cy="120" r="3.5" fill="#FBBF24" opacity="0.7" />
  <circle cx="307" cy="120" r="3.5" fill="#FBBF24" opacity="0.7" />

  <!-- Text RMS -->
  <text x="256" y="340" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="76" font-weight="900" fill="#FFFFFF" text-anchor="middle" letter-spacing="4">RMS</text>

  <!-- Subtitle Badge -->
  <rect x="156" y="365" width="200" height="30" rx="15" fill="#0284C7" fill-opacity="0.25" stroke="#38BDF8" stroke-width="1.5" stroke-opacity="0.5" />
  <text x="256" y="386" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="14" font-weight="800" fill="#38BDF8" text-anchor="middle" letter-spacing="2.5">RESTAURANT SUITE</text>
</svg>'''
    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(svg_content)
    print(f"Generated SVG: {output_path}")

def main():
    print("Generating RMS Brand Assets...")
    
    # 1. Mobile App Icon (1024x1024)
    icon = create_brand_logo(size=(1024, 1024))
    icon.save("apps/mobile/assets/icon.png", format="PNG")
    print("Saved apps/mobile/assets/icon.png")

    # 2. Android Adaptive Icon (1024x1024, transparent background)
    adaptive = create_brand_logo(size=(1024, 1024), is_adaptive=True, transparent=True)
    adaptive.save("apps/mobile/assets/adaptive-icon.png", format="PNG")
    print("Saved apps/mobile/assets/adaptive-icon.png")

    # 3. Mobile Splash Screen (1242x2436)
    splash = create_splash_screen(size=(1242, 2436))
    splash.save("apps/mobile/assets/splash.png", format="PNG")
    print("Saved apps/mobile/assets/splash.png")

    # 4. Mobile Favicon (192x192)
    fav = create_brand_logo(size=(192, 192))
    fav.save("apps/mobile/assets/favicon.png", format="PNG")
    print("Saved apps/mobile/assets/favicon.png")

    # 5. Web Logo (512x512)
    web_logo = create_brand_logo(size=(512, 512))
    web_logo.save("apps/web/public/logo.png", format="PNG")
    print("Saved apps/web/public/logo.png")

    # 6. Web Favicon (64x64)
    web_fav = create_brand_logo(size=(64, 64))
    web_fav.save("apps/web/public/favicon.png", format="PNG")
    print("Saved apps/web/public/favicon.png")

    # 7. Web SVG Logo
    create_svg_logo("apps/web/public/logo.svg")
    create_svg_logo("apps/mobile/assets/logo.svg")

    print("All branding assets generated successfully!")

if __name__ == "__main__":
    main()
