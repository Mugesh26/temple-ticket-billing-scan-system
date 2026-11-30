import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      app_title: 'Temple Ticket Billing & Scan System',
      temple_default_name: 'Arulmigu Sri Meenakshi Sundareswarar Temple',
      nav: {
        counter: 'Counter Billing',
        gate_scan: 'Gate Scanner',
        admin: 'Admin Management',
        reports: 'Reports & Analytics',
        settings: 'Settings',
        logout: 'Logout'
      },
      roles: {
        ADMIN: 'Administrator',
        COUNTER: 'Counter Staff',
        GATE: 'Gate Scanner'
      },
      login: {
        title: 'Staff Login',
        subtitle: 'Enter your credentials to access the ticket system',
        username: 'Username',
        password: 'Password',
        sign_in: 'Sign In',
        invalid_credentials: 'Invalid username or password',
        account_inactive: 'Account is deactivated',
        must_change_pw: 'You must change your default password to continue'
      },
      counter: {
        title: 'Ticket Billing Counter',
        subtitle: 'Select ticket types, enter devotee details, and take payment',
        ticket_types: 'Available Ticket Types',
        devotee_name: 'Devotee Name (Optional)',
        devotee_phone: 'Phone Number (Optional)',
        visit_date: 'Visit Date',
        slot: 'Slot / Pooja Time',
        payment_mode: 'Payment Mode',
        cash: 'Cash',
        upi: 'UPI / QR',
        card: 'Card',
        qty: 'Qty',
        total: 'Total Amount',
        running_total: 'Payable Amount',
        take_payment_print: 'Take Payment & Print (Enter)',
        reprint_last: 'Reprint Last Bill',
        clear: 'Clear Selection',
        free: 'Free',
        bill_created_success: 'Bill {{billNo}} created with {{count}} tickets!',
        printing_in_progress: 'Sending to 80mm thermal printer...',
        reprint_requested: 'Reprint request sent for approval'
      },
      gate: {
        title: 'Temple Entry Gate Scanner',
        subtitle: 'Scan barcode on ticket or enter code manually',
        ready_prompt: 'READY TO SCAN TICKET',
        input_placeholder: 'Barcode scanner input (auto-focused)...',
        manual_entry: 'Manual Code Entry',
        submit_code: 'Verify Code',
        valid_title: 'ENTRY GRANTED - VALID TICKET',
        invalid_title: 'ENTRY DENIED - INVALID',
        already_used: 'ALREADY USED',
        not_found: 'TICKET NOT FOUND',
        cancelled: 'TICKET CANCELLED',
        wrong_date: 'WRONG VISIT DATE',
        expired: 'TICKET EXPIRED',
        ticket_type: 'Ticket Type',
        devotee: 'Devotee',
        scanned_at: 'Scanned Time',
        recent_scans: 'Recent Gate Activity',
        auto_reset_hint: 'Screen will auto-reset in 3 seconds...',
        gate_lane: 'Gate Lane'
      },
      admin: {
        title: 'Administration',
        users_tab: 'Staff Users',
        tickets_tab: 'Ticket Directory',
        types_tab: 'Ticket Types & Pricing',
        reprints_tab: 'Reprint Approvals',
        add_user: 'Add New Staff',
        edit_user: 'Edit Staff',
        add_ticket_type: 'Add Ticket Type',
        edit_ticket_type: 'Edit Ticket Type',
        cancel_ticket: 'Cancel Ticket',
        cancel_reason: 'Cancellation Reason',
        approve: 'Approve',
        reject: 'Reject',
        active: 'Active',
        inactive: 'Inactive',
        save: 'Save Changes',
        close: 'Close'
      },
      reports: {
        title: 'Temple Collection Reports',
        subtitle: 'View collections, attendance, and export data',
        daily_summary: 'Daily Collection Summary',
        by_type: 'Collections by Ticket Type',
        by_staff: 'Staff Collection Breakdown',
        sold_vs_entered: 'Tickets Sold vs Entered',
        total_revenue: 'Total Revenue',
        total_bills: 'Total Bills',
        total_sold: 'Tickets Sold',
        total_entered: 'Devotees Entered',
        pending_entry: 'Pending Entry',
        cancelled: 'Cancelled',
        export_csv: 'Export to Excel / CSV',
        date_from: 'From Date',
        date_to: 'To Date',
        filter: 'Apply Filter'
      },
      settings: {
        title: 'System Settings',
        temple_info: 'Temple Details',
        temple_name_en: 'Temple Name (English)',
        temple_name_ta: 'Temple Name (Tamil)',
        address_en: 'Address (English)',
        address_ta: 'Address (Tamil)',
        ticket_footer_en: 'Ticket Footer Notice (English)',
        ticket_footer_ta: 'Ticket Footer Notice (Tamil)',
        gate_name: 'Gate Name / Location',
        printer_selection: '80mm Thermal Printer',
        test_print: 'Print Test Ticket',
        save_settings: 'Save Settings',
        client_server_config: 'Network Mode Configuration',
        server_ip: 'Central Server LAN Address (e.g. http://192.168.1.10:4000)'
      },
      common: {
        loading: 'Loading...',
        success: 'Success',
        error: 'Error',
        confirm: 'Confirm',
        cancel: 'Cancel',
        inr: '₹',
        date: 'Date',
        status: 'Status',
        actions: 'Actions'
      }
    }
  },
  ta: {
    translation: {
      app_title: 'திருக்கோயில் அனுமதிச் சீட்டு மற்றும் நுழைவு சரிபார்ப்பு அமைப்பு',
      temple_default_name: 'அருள்மிகு மீனாட்சி சுந்தரேஸ்வரர் திருக்கோயில்',
      nav: {
        counter: 'கட்டண ரசீது பிரிவு',
        gate_scan: 'நுழைவு வாயில் ஸ்கேனர்',
        admin: 'நிர்வாகப் பிரிவு',
        reports: 'வருவாய் அறிக்கைகள்',
        settings: 'அமைப்புகள்',
        logout: 'வெளியேறு'
      },
      roles: {
        ADMIN: 'முதன்மை நிர்வாகி',
        COUNTER: 'கட்டண கவுண்டர் பணியாளர்',
        GATE: 'வாயில் சரிபார்ப்பாளர்'
      },
      login: {
        title: 'பணியாளர் உள்நுழைவு',
        subtitle: 'கணினியைப் பயன்படுத்த உங்கள் பயனர் விவரங்களை உள்ளிடவும்',
        username: 'பயனர் பெயர்',
        password: 'கடவுச்சொல்',
        sign_in: 'உள்நுழைக',
        invalid_credentials: 'பயனர் பெயர் அல்லது கடவுச்சொல் தவறானது',
        account_inactive: 'கணக்கு முடக்கப்பட்டுள்ளது',
        must_change_pw: 'தொடர புதிய கடவுச்சொல்லை அமைக்க வேண்டும்'
      },
      counter: {
        title: 'டிக்கெட் கவுண்டர் கட்டண பிரிவு',
        subtitle: 'டிக்கெட் வகையைத் தேர்ந்தெடுத்து கட்டணம் பெற்று அச்சிடவும்',
        ticket_types: 'டிக்கெட் வகைகள்',
        devotee_name: 'பக்தர் பெயர் (விருப்பத்திற்குரியது)',
        devotee_phone: 'கைபேசி எண் (விருப்பத்திற்குரியது)',
        visit_date: 'தரிசன தேதி',
        slot: 'நேரம் / பூஜை விவரம்',
        payment_mode: 'கட்டண முறை',
        cash: 'பணம் (Cash)',
        upi: 'யு.பி.ஐ (UPI / QR)',
        card: 'அட்டை (Card)',
        qty: 'எண்ணிக்கை',
        total: 'மொத்த கட்டணம்',
        running_total: 'செலுத்த வேண்டிய தொகை',
        take_payment_print: 'கட்டணம் பெற்று அச்சிடு (Enter)',
        reprint_last: 'முந்தைய ரசீதை மீண்டும் அச்சிடு',
        clear: 'அழித்து புதிதாக செய்',
        free: 'இலவசம்',
        bill_created_success: 'ரசீது எண் {{billNo}} வெற்றிகரமாக அச்சிடப்படுகிறது!',
        printing_in_progress: '80mm தெர்மல் பிரிண்டருக்கு அனுப்பப்படுகிறது...',
        reprint_requested: 'மறுஅச்சு கோரிக்கை நிர்வாகிக்கு அனுப்பப்பட்டது'
      },
      gate: {
        title: 'கோயில் நுழைவு வாயில் சரிபார்ப்பு',
        subtitle: 'பார்கோடை ஸ்கேன் செய்யவும் அல்லது குறியீட்டை உள்ளிடவும்',
        ready_prompt: 'டிக்கெட் ஸ்கேன் செய்ய தயார்',
        input_placeholder: 'ஸ்கேனர் குறியீடு (தானாக உள்ளீடு ஆகும்)...',
        manual_entry: 'கைமுறை குறியீடு உள்ளீடு',
        submit_code: 'சரிபார்',
        valid_title: 'செல்லுபடியாகும் - உள்ளே செல்லலாம்',
        invalid_title: 'செல்லுபடியாகாது - அனுமதி இல்லை',
        already_used: 'ஏற்கனவே பயன்படுத்தப்பட்டது',
        not_found: 'அனுமதிச் சீட்டு காணப்படவில்லை',
        cancelled: 'டிக்கெட் ரத்து செய்யப்பட்டுள்ளது',
        wrong_date: 'தவறான தரிசன தேதி',
        expired: 'காலாவதியானது',
        ticket_type: 'டிக்கெட் வகை',
        devotee: 'பக்தர் பெயர்',
        scanned_at: 'ஸ்கேன் செய்யப்பட்ட நேரம்',
        recent_scans: 'சமீபத்திய வாயில் பதிவுகள்',
        auto_reset_hint: '3 வினாடிகளில் திரை மீண்டும் தயாராகும்...',
        gate_lane: 'வாயில் வரிசை'
      },
      admin: {
        title: 'கணினி நிர்வாகம்',
        users_tab: 'பணியாளர்கள்',
        tickets_tab: 'டிக்கெட் விபரம்',
        types_tab: 'டிக்கெட் வகைகள் & கட்டணம்',
        reprints_tab: 'மறுஅச்சு ஒப்புதல்கள்',
        add_user: 'புதிய பணியாளர் சேர்',
        edit_user: 'பணியாளர் திருத்து',
        add_ticket_type: 'புதிய டிக்கெட் வகை',
        edit_ticket_type: 'டிக்கெட் வகை திருத்து',
        cancel_ticket: 'டிக்கெட் ரத்து செய்',
        cancel_reason: 'ரத்து செய்வதற்கான காரணம்',
        approve: 'ஒப்புதல் அளி',
        reject: 'நிராகரி',
        active: 'செயலில் உள்ளது',
        inactive: 'செயலற்றது',
        save: 'சேமிக்க',
        close: 'மூடுக'
      },
      reports: {
        title: 'வருவாய் மற்றும் வருகை அறிக்கைகள்',
        subtitle: 'தினசரி வருவாய் மற்றும் பக்தர்களின் வருகை விவரங்கள்',
        daily_summary: 'தினசரி வசூல் சுருக்கம்',
        by_type: 'டிக்கெட் வாரியான வசூல்',
        by_staff: 'பணியாளர் வாரியான வசூல்',
        sold_vs_entered: 'விற்பனையான vs நுழைந்த எண்ணிக்கை',
        total_revenue: 'மொத்த வசூல்',
        total_bills: 'மொத்த ரசீதுகள்',
        total_sold: 'விற்பனையான டிக்கெட்டுகள்',
        total_entered: 'கோயிலுக்குள் நுழைந்தவர்கள்',
        pending_entry: 'இன்னும் நுழையாதவர்கள்',
        cancelled: 'ரத்து செய்யப்பட்டவை',
        export_csv: 'Excel கோப்பாக பதிவிறக்கு (CSV)',
        date_from: 'தொடக்க தேதி',
        date_to: 'முடிவு தேதி',
        filter: 'தேடு'
      },
      settings: {
        title: 'அமைப்புகள்',
        temple_info: 'திருக்கோயில் விவரங்கள்',
        temple_name_en: 'கோயில் பெயர் (ஆங்கிலம்)',
        temple_name_ta: 'கோயில் பெயர் (தமிழ்)',
        address_en: 'முகவரி (ஆங்கிலம்)',
        address_ta: 'முகவரி (தமிழ்)',
        ticket_footer_en: 'டிக்கெட் அடிக்குறிப்பு (ஆங்கிலம்)',
        ticket_footer_ta: 'டிக்கெட் அடிக்குறிப்பு (தமிழ்)',
        gate_name: 'வாயில் பெயர் / இருப்பிடம்',
        printer_selection: '80mm தெர்மல் பிரிண்டர்',
        test_print: 'மாதிரி அச்சு செய்க',
        save_settings: 'அமைப்புகளை சேமி',
        client_server_config: 'நெட்வொர்க் இணைப்பு அமைப்புகள்',
        server_ip: 'மைய சர்வர் முகவரி (எ.கா: http://192.168.1.10:4000)'
      },
      common: {
        loading: 'ஏற்றுகிறது...',
        success: 'வெற்றி',
        error: 'பிழை',
        confirm: 'உறுதி செய்',
        cancel: 'ரத்து',
        inr: '₹',
        date: 'தேதி',
        status: 'நிலை',
        actions: 'செயல்கள்'
      }
    }
  }
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: localStorage.getItem('temple_lang') || 'ta', // Default to Tamil as requested for Tamil Nadu temple
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
