-- Default Seed Data for Temple Ticket Billing & Scan System

-- Default ticket types as specified:
-- General Darshan ₹0, Special Darshan ₹50, Archana ₹100, Abishekam ₹500 (with Tamil names)
INSERT INTO ticket_types (name_en, name_ta, price, is_active)
VALUES 
    ('General Darshan', 'பொது தரிசனம்', 0.00, TRUE),
    ('Special Darshan', 'சிறப்பு தரிசனம்', 50.00, TRUE),
    ('Archana', 'அர்ச்சனை', 100.00, TRUE),
    ('Abishekam', 'அபிஷேகம்', 500.00, TRUE)
ON CONFLICT DO NOTHING;

-- Default System Settings
INSERT INTO system_settings (key, value)
VALUES 
    ('temple_name_en', 'Arulmigu Sri Meenakshi Sundareswarar Temple'),
    ('temple_name_ta', 'அருள்மிகு மீனாட்சி சுந்தரேஸ்வரர் திருக்கோயில்'),
    ('temple_address_en', 'Madurai, Tamil Nadu - 625001'),
    ('temple_address_ta', 'மதுரை, தமிழ்நாடு - 625001'),
    ('ticket_footer_en', 'Valid for single entry only on the date of issue. No refunds.'),
    ('ticket_footer_ta', 'வழங்கப்பட்ட தேதியில் ஒரு முறை மட்டுமே செல்லுபடியாகும். கட்டணம் திரும்பப் பெறப்படாது.'),
    ('gate_name', 'Main South Gopuram Gate'),
    ('selected_printer', '')
ON CONFLICT (key) DO NOTHING;
