/**
 * FluidClinic AI Suite - Deterministic WhatsApp Bot Engine
 * Replaces generative AI with a 100% stable, predefined conversational state tree.
 * Fully white-label compatible and handles the 10-day review rule and support escalations mathematically.
 */

class GeminiAgent {
  constructor() {}

  // Process sandbox messages using a deterministic state router
  processWhatsAppMessage(message, phone) {
    const msg = message.toLowerCase().trim();
    const patient = window.ClinicDB.getPatient(phone);
    const lastConsult = patient ? window.ClinicDB.getLastConsultation(phone) : null;
    const lastConsultDate = lastConsult ? lastConsult.created_at : null;
    const config = window.ClinicDB.getConfig();
    const clinicName = config.clinicName || 'FluidClinic';

    let reply = "";
    let intent = "general_inquiry";
    let visitType = null;
    let isArgumentative = false;
    let buttons = [];

    // --- State Machine Router ---

    // 1. MAIN MENU (hi, hello, start, or GOTO_MAIN payload)
    if (msg.includes('hi') || msg.includes('hello') || msg.includes('start') || msg.includes('namaste') || msg === 'goto_main') {
      reply = `Thank you for contacting <strong>${clinicName}</strong>.<br>Please select any of the options below to proceed:`;
      buttons = [
        { label: "📅 I want to book an appointment", payload: "MENU_BOOK" },
        { label: "🎁 I want to schedule a review", payload: "MENU_REVIEW" },
        { label: "📞 I want to talk to someone", payload: "MENU_SUPPORT" }
      ];
      intent = "general_inquiry";
    }
    
    // 2. MENU BOOK (I want to book an appointment button clicked)
    else if (msg === 'menu_book' || msg.includes('book') || msg.includes('appointment')) {
      reply = `You selected: <strong>Book an Appointment</strong>.<br>Proceeding with Fresh Paid Consultation token registration. (Fee: ₹${config.consultationFee}).`;
      buttons = [
        { label: "✅ Confirm Fresh Consultation Booking", payload: "CONFIRM_FRESH" },
        { label: "◀ Go Back to Main Menu", payload: "GOTO_MAIN" }
      ];
      intent = "general_inquiry";
    }
    
    // 3. MENU REVIEW (I want to schedule a review button clicked)
    else if (msg === 'menu_review' || msg.includes('review') || msg.includes('follow-up') || msg.includes('follow up')) {
      if (!patient) {
        reply = `Mee phone number paina elanti completed record ledhu. Standard Fresh Paid Consultation book cheyyamantara?`;
        buttons = [
          { label: "✅ Confirm Fresh Consultation Booking", payload: "CONFIRM_FRESH" },
          { label: "◀ Go Back to Main Menu", payload: "GOTO_MAIN" }
        ];
      } else if (!lastConsultDate) {
        reply = `Hello ${patient.name}!<br>Mee phone number paina completed consultation record ledhu. So complimentary review eligibility ledhu. Fresh Paid Consultation arrange cheyyamantara?`;
        buttons = [
          { label: "✅ Confirm Fresh Consultation Booking", payload: "CONFIRM_FRESH" },
          { label: "◀ Go Back to Main Menu", payload: "GOTO_MAIN" }
        ];
      } else {
        // Calculate 10-day review rule
        const lastDate = new Date(lastConsultDate);
        const today = new Date();
        const diffTime = Math.abs(today - lastDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays <= 10) {
          reply = `Hello ${patient.name}!<br>Mee primary consultation date ${lastDate.toLocaleDateString()} (within 10-day complimentary limit). Proceed to book your free follow-up review?`;
          buttons = [
            { label: "🎁 Confirm Free Complimentary Review", payload: "CONFIRM_FREE_REVIEW" },
            { label: "◀ Go Back to Main Menu", payload: "GOTO_MAIN" }
          ];
        } else {
          reply = `Your complimentary 10-day review period has expired (completed ${diffDays} days ago). Let's arrange a fresh paid consultation tracking token for you.`;
          buttons = [
            { label: "✅ Confirm Paid Consultation Booking", payload: "CONFIRM_FRESH" },
            { label: "◀ Go Back to Main Menu", payload: "GOTO_MAIN" }
          ];
        }
      }
      intent = "general_inquiry";
    }
    
    // 4. CONFIRM FRESH BOOKING
    else if (msg === 'confirm_fresh') {
      reply = `Done! Mee Fresh Consultation confirm aindi. Assigned Token details will print below:`;
      intent = "book_appointment";
      visitType = lastConsult ? "Paid Consultation" : "Fresh Paid Consultation";
    }
    
    // 5. CONFIRM FREE REVIEW
    else if (msg === 'confirm_free_review') {
      reply = `Done! Mee Complimentary Review confirm aindi. Assigned Token details will print below:`;
      intent = "book_appointment";
      visitType = "Complimentary Review";
    }
    
    // 6. TALK TO SUPPORT (Fee disputes / Arguments or talk to someone button)
    else if (msg === 'menu_support' || msg.includes('talk') || msg.includes('support') || msg.includes('waive') || msg.includes('free') || msg.includes('dispute') || msg.includes('discount')) {
      reply = "Transferring your details to our front desk lead to verify manually.";
      intent = "fee_dispute";
      isArgumentative = true;
    }
    
    // 7. Fallback for random typing
    else {
      reply = `Mee message naku artham kaledu. Click below to load the main interactive clinic portal:`;
      buttons = [
        { label: "🏠 Load Main Interactive Menu", payload: "GOTO_MAIN" }
      ];
    }

    return { reply, intent, visitType, isArgumentative, buttons };
  }
}

// Make globally available
window.GeminiAgent = new GeminiAgent();
