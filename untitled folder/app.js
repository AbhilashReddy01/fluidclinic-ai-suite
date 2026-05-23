/**
 * FluidClinic AI Suite - Application Coordinator
 * Binds database triggers, AI agent processing, active dashboard updates, and cron tasks to the UI.
 */

// Track selected visit category in Receptionist registration
let selectedVisitType = 'Fresh Paid Consultation';

// Portal Security Access Role ('receptionist' or 'doctor')
let activePortalRole = 'receptionist';

// WhatsApp Sandbox state
let currentPatientPhone = '9989012345'; // Default to Lakshmi (Registered 8 days ago)
const mockWhatsAppChats = {}; // In-memory database of chat threads per phone

// Mock profiles for quick testing in WhatsApp Sandbox
const mockProfiles = [
  { phone: '9989012345', name: 'Dr. Lakshmi Reddy', desc: 'Registered 8 days ago (Review Active)' },
  { phone: '9123456789', name: 'Vijay Kumar', desc: 'Registered 5 days ago (Review Active)' },
  { phone: '9848022338', name: 'Srikanth Rao', desc: 'Registered 15 days ago (Review Expired)' },
  { phone: '9550123456', name: 'New Patient (Unregistered)', desc: 'Not in database yet' }
];

// Initialize on page load
window.addEventListener('DOMContentLoaded', () => {
  // Load Configurations
  loadConfigForm();
  
  // Apply Dynamic branding parameters (white labeling)
  applyDynamicBranding();
  
  // Set default portal role locks
  updatePortalRoleView();
  
  // Render views
  renderAll();

  // Initialize WhatsApp chat histories
  initWhatsAppHistories();
  
  // Render WhatsApp panel
  renderWhatsAppProfileChips();
  renderWhatsAppChatThread();
});

// --- WHITE-LABEL BRANDING ENGINE ---
function applyDynamicBranding() {
  const config = window.ClinicDB.getConfig();
  
  // 1. Update browser tab title
  document.title = `${config.clinicName} - Clinic Suite`;
  
  // 2. Update Header elements
  const titleEl = document.querySelector('.brand-title');
  if (titleEl) titleEl.innerText = config.clinicName;
  
  const initialsEl = document.querySelector('.brand-logo');
  if (initialsEl) initialsEl.innerText = config.clinicInitials;
  
  const locationEl = document.querySelector('.brand-location');
  if (locationEl) locationEl.innerText = config.clinicLocation;
  
  // 3. Update CSS Theme Color Dynamically
  document.documentElement.style.setProperty('--primary', config.clinicPrimaryColor);
  
  // Compute dark/hover shade dynamically by converting hex to slightly darker hsl
  document.documentElement.style.setProperty('--primary-hover', adjustColorBrightness(config.clinicPrimaryColor, -15));
}

// Utility to slightly darken or lighten brand color pickers
function adjustColorBrightness(hex, percent) {
  let R = parseInt(hex.substring(1, 3), 16);
  let G = parseInt(hex.substring(3, 5), 16);
  let B = parseInt(hex.substring(5, 7), 16);

  R = parseInt(R * (100 + percent) / 100);
  G = parseInt(G * (100 + percent) / 100);
  B = parseInt(B * (100 + percent) / 100);

  R = (R < 255) ? R : 255;
  G = (G < 255) ? G : 255;
  B = (B < 255) ? B : 255;

  R = (R > 0) ? R : 0;
  G = (G > 0) ? G : 0;
  B = (B > 0) ? B : 0;

  const rHex = R.toString(16).padStart(2, '0');
  const gHex = G.toString(16).padStart(2, '0');
  const bHex = B.toString(16).padStart(2, '0');

  return `#${rHex}${gHex}${bHex}`;
}

// --- PORTAL ROLE-BASED ACCESS CONTROL GATE ---
function updatePortalRoleView() {
  const tabDoctor = document.getElementById('tab-doctor');
  const tabWhatsapp = document.getElementById('tab-whatsapp');
  const tabConfig = document.getElementById('tab-config');
  const roleBadge = document.getElementById('portal-role-badge');
  const lockBtn = document.getElementById('btn-portal-lock');

  if (activePortalRole === 'receptionist') {
    // Hide administrative and clinician panels
    if (tabDoctor) tabDoctor.style.display = 'none';
    if (tabWhatsapp) tabWhatsapp.style.display = 'none';
    if (tabConfig) tabConfig.style.display = 'none';

    if (roleBadge) {
      roleBadge.innerText = 'Desk: Receptionist Only';
      roleBadge.style.color = '#64748b';
    }
    if (lockBtn) {
      lockBtn.innerHTML = 'Unlock Portal 🔓';
      lockBtn.style.color = 'var(--primary)';
    }
    
    // Auto shift to receptionist view just in case
    switchTab('receptionist');
  } else {
    // Show all panels for Authorized Doctor/Clinician
    if (tabDoctor) tabDoctor.style.display = 'flex';
    if (tabWhatsapp) tabWhatsapp.style.display = 'flex';
    if (tabConfig) tabConfig.style.display = 'flex';

    if (roleBadge) {
      roleBadge.innerText = 'Portal: Doctor Authorized';
      roleBadge.style.color = 'var(--primary)';
    }
    if (lockBtn) {
      lockBtn.innerHTML = 'Lock Workspace 🔒';
      lockBtn.style.color = 'var(--status-danger-text)';
    }
  }
}

function handleRoleToggle() {
  if (activePortalRole === 'doctor') {
    // Relock workspace instantly
    activePortalRole = 'receptionist';
    updatePortalRoleView();
    showToast("Portal Locked", "Clinician views secured. Portal returned to Receptionist-only mode.", "primary");
  } else {
    // Open Clinician PIN passcode modal
    const modal = document.getElementById('pin-modal');
    if (modal) {
      modal.classList.add('active');
      document.getElementById('portal-pin-input').value = '';
      document.getElementById('portal-pin-input').focus();
    }
  }
}

function closePinModal() {
  const modal = document.getElementById('pin-modal');
  if (modal) modal.classList.remove('active');
}

function verifyPortalPin(e) {
  e.preventDefault();
  
  const pinInput = document.getElementById('portal-pin-input');
  const inputPin = pinInput.value.trim();
  const config = window.ClinicDB.getConfig();

  if (inputPin === config.clinicPin) {
    // Success: Unlock all tabs
    activePortalRole = 'doctor';
    updatePortalRoleView();
    closePinModal();
    
    // Automatically switch tabs to show doctor portal
    switchTab('doctor');
    showToast("Passcode Confirmed", "Welcome Dr. Prasad! Clinician portal unlocked successfully.", "primary");
  } else {
    // Shake modal or clear input on invalid attempt
    pinInput.style.animation = 'shake 0.3s ease';
    setTimeout(() => pinInput.style.animation = '', 300);
    pinInput.value = '';
    showToast("Invalid Passcode", "Incorrect clinician security PIN. Access denied.", "danger");
  }
}

// --- NAVIGATION CORE ---
function switchTab(tabId) {
  // Toggle Nav Buttons
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById(`tab-${tabId}`).classList.add('active');

  // Toggle Panels
  document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.remove('active'));
  document.getElementById(`panel-${tabId}`).classList.add('active');

  // Render updates
  renderAll();
}

// --- RENDER COORDINATOR ---
function renderAll() {
  renderReceptionistQueue();
  renderDoctorDashboard();

  // Update Global Active Token Banner
  const currentToken = window.ClinicDB.getCurrentActiveToken();
  const tokenDisplay = document.getElementById('global-live-token');
  if (tokenDisplay) {
    tokenDisplay.innerText = currentToken > 0 ? currentToken : '0';
  }

  // Update EOD Pending Count dynamically in configuration / cron panel
  const queue = window.ClinicDB.getTodayQueue();
  const eodPendingCount = document.getElementById('eod-pending-count');
  if (eodPendingCount) {
    eodPendingCount.innerText = `${queue.length} transaction${queue.length === 1 ? '' : 's'} pending archive`;
  }
}

// Simulated active patient notification text message delivery
function sendPatientWhatsAppNotification(phone, name, tokenNumber, visitType, isOnline = false) {
  const currentToken = window.ClinicDB.getCurrentActiveToken();
  // Find the visit's creation time to calculate wait count
  const visits = window.ClinicDB.getVisits();
  const patientVisit = visits.find(v => v.patient_phone === phone && v.calculated_token_number === tokenNumber && v.status === 'Waiting');
  const creationTime = patientVisit ? patientVisit.created_at : new Date().toISOString();
  
  const waitingCount = window.ClinicDB.getWaitingAheadCount(creationTime);
  const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const config = window.ClinicDB.getConfig();
  
  // Make sure chat history thread exists
  if (!mockWhatsAppChats[phone]) {
    mockWhatsAppChats[phone] = [];
  }
  
  const originTag = isOnline ? "Online AI Booking" : "Receptionist Walk-In Desk";
  const currentTokenLabel = currentToken > 0 ? `#${currentToken}` : "None (Starting soon)";
  const waitingLabel = waitingCount > 0 ? `${waitingCount} patients` : "None (You are next!)";
  
  let notificationText = `📢 <strong>Token Confirmation (${originTag}):</strong><br>` +
    `Hello ${name}! Mee ${visitType} token successfully reserve aindi.<br>` +
    `• Your Token: <strong>#${tokenNumber}</strong><br>` +
    `• Current Live Token: <strong>${currentTokenLabel}</strong><br>` +
    `• Patients Ahead of You: <strong>${waitingLabel}</strong><br><br>` +
    `Thank you for choosing ${config.clinicName}! Click below to check live status instantly:`;
    
  // Append Predefined WhatsApp Reply Buttons
  notificationText += `<br><br>` +
    `<button class="wa-interactive-btn" onclick="handleWhatsAppBotAction('${phone}', 'CHECK_LIVE')">📊 Check Live Active Token</button>` +
    `<button class="wa-interactive-btn" onclick="handleWhatsAppBotAction('${phone}', 'CHECK_AHEAD')">👥 Patients Ahead of Me</button>` +
    `<button class="wa-interactive-btn" onclick="handleWhatsAppBotAction('${phone}', 'CANCEL_TOKEN')">❌ Cancel Token Reservation</button>`;
    
  mockWhatsAppChats[phone].push({
    sender: 'AI',
    text: notificationText,
    time: nowStr
  });
  
  // If sandbox is currently viewing this patient, re-render chat window instantly
  if (currentPatientPhone === phone) {
    renderWhatsAppChatThread();
  }
}

// Dynamically append new patients to the WhatsApp Sandbox profile selector list
function addPatientToSandboxProfiles(phone, name, desc) {
  const cleanPhone = phone.trim();
  const exists = mockProfiles.find(p => p.phone === cleanPhone);
  if (!exists) {
    mockProfiles.push({ phone: cleanPhone, name: name.trim(), desc });
    
    // Initialize clean chat history for them so they can receive welcome alerts
    if (!mockWhatsAppChats[cleanPhone]) {
      mockWhatsAppChats[cleanPhone] = [
        { sender: 'AI', text: `Welcome to our hospital WhatsApp support. Send "Hi" to start the dynamic menu.`, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
      ];
    }
    
    // Re-render sandbox selector chips instantly
    renderWhatsAppProfileChips();
  }
}

// Core Centralized WhatsApp Input Handler (Menu Trees & Actions)
async function processWhatsAppInput(text, phone, isButtonClicked = false) {
  const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const activeProfile = mockProfiles.find(p => p.phone === phone);
  
  // 1. Push user message bubble to chat thread
  let userBubbleText = text;
  
  // Translate payload strings to clear human-readable messages for the chat bubble
  if (isButtonClicked) {
    if (text === 'GOTO_MAIN') userBubbleText = "🏠 Load Main Menu";
    else if (text === 'MENU_BOOK') userBubbleText = "📅 I want to book an appointment";
    else if (text === 'MENU_REVIEW') userBubbleText = "🎁 I want to schedule a review";
    else if (text === 'MENU_SUPPORT') userBubbleText = "📞 I want to talk to someone";
    else if (text === 'CONFIRM_FRESH') userBubbleText = "✅ Confirm Fresh Consultation Booking";
    else if (text === 'CONFIRM_FREE_REVIEW') userBubbleText = "🎁 Confirm Free Complimentary Review";
    else if (text === 'CHECK_LIVE') userBubbleText = "📊 Check Live Active Token";
    else if (text === 'CHECK_AHEAD') userBubbleText = "👥 Patients Ahead of Me";
    else if (text === 'CANCEL_TOKEN') userBubbleText = "❌ Cancel Token Reservation";
  }

  mockWhatsAppChats[phone].push({
    sender: 'user',
    text: userBubbleText,
    time: nowStr
  });
  renderWhatsAppChatThread();

  // 2. Intercept raw status/cancel checks directly for maximum speed and bypass LLMs
  if (text === 'CHECK_LIVE') {
    const currentToken = window.ClinicDB.getCurrentActiveToken();
    const currentLabel = currentToken > 0 ? `#${currentToken}` : "None (Waiting to start)";
    mockWhatsAppChats[phone].push({
      sender: 'AI',
      text: `🤖 <strong>Live Active Token:</strong> Doctor Prasad is currently seeing Token <strong>${currentLabel}</strong>.`,
      time: nowStr
    });
    renderWhatsAppChatThread();
    return;
  }
  
  if (text === 'CHECK_AHEAD') {
    const queue = window.ClinicDB.getTodayQueue();
    const activeVisit = queue.find(v => v.patient_phone === phone && v.status === 'Waiting');
    let aiText = "";
    if (activeVisit) {
      const ahead = window.ClinicDB.getWaitingAheadCount(activeVisit.created_at);
      const aheadLabel = ahead > 0 ? `exactly <strong>${ahead} patients</strong>` : "<strong>None! You are next in line.</strong>";
      aiText = `🤖 <strong>Queue Position:</strong> There are ${aheadLabel} waiting ahead of you.`;
    } else {
      aiText = `🤖 <strong>Queue Position:</strong> You do not have an active waiting token today in our queue.`;
    }
    mockWhatsAppChats[phone].push({
      sender: 'AI',
      text: aiText,
      time: nowStr
    });
    renderWhatsAppChatThread();
    return;
  }

  if (text === 'CANCEL_TOKEN') {
    const queue = window.ClinicDB.getTodayQueue();
    const activeVisit = queue.find(v => v.patient_phone === phone && v.status !== 'Completed');
    let aiText = "";
    if (activeVisit) {
      window.ClinicDB.updateVisitStatus(activeVisit.visit_id, 'Completed');
      aiText = `🤖 <strong>Cancellation Confirmed:</strong> Mee Token #${activeVisit.calculated_token_number} cancel aindi. Your reservation has been removed from the live doctor queue.`;
      showToast("Token Cancelled", `Token #${activeVisit.calculated_token_number} cancelled by patient via WhatsApp.`, "primary");
      renderAll();
    } else {
      aiText = `🤖 <strong>Cancellation Failed:</strong> There are no active token bookings found for your phone today.`;
    }
    mockWhatsAppChats[phone].push({
      sender: 'AI',
      text: aiText,
      time: nowStr
    });
    renderWhatsAppChatThread();
    return;
  }

  // Show typing indicator
  mockWhatsAppChats[phone].push({
    sender: 'AI',
    text: "typing...",
    time: nowStr,
    isTyping: true
  });
  renderWhatsAppChatThread();

  // 3. Call Bot Menu Tree Router (Deterministic State Machine in gemini.js)
  const agentResponse = await window.GeminiAgent.processWhatsAppMessage(text, phone);
  
  // Remove typing indicator
  mockWhatsAppChats[phone] = mockWhatsAppChats[phone].filter(m => !m.isTyping);

  // 4. Append dynamic interactive reply buttons to the AI message bubble
  let replyText = agentResponse.reply;
  if (agentResponse.buttons && agentResponse.buttons.length > 0) {
    replyText += "<br><br>" + agentResponse.buttons.map(b => 
      `<button class="wa-interactive-btn" onclick="handleWhatsAppBotAction('${phone}', '${b.payload}')">${b.label}</button>`
    ).join('');
  }

  // Push AI reply bubble
  mockWhatsAppChats[phone].push({
    sender: 'AI',
    text: replyText,
    time: nowStr
  });
  renderWhatsAppChatThread();

  // 5. Apply Database Mutations & Alert Side-Effects
  
  // Guardrail Flag Escalation Trigger
  if (agentResponse.isArgumentative) {
    const queue = window.ClinicDB.getTodayQueue();
    let userVisit = queue.find(v => v.patient_phone === phone && v.status !== 'Completed');
    if (!userVisit) {
      userVisit = window.ClinicDB.addVisit(phone, 'Paid Consultation', 'Online');
    }
    window.ClinicDB.updateVisitGuardrail(userVisit.visit_id, 'Requires Human Intervention');
    showToast("⚠️ Escalation Alert!", `Patient is disputing fees. Pushed to Receptionist Queue!`, "danger");
    renderAll();
  } 
  
  // Process Booking Confirmation
  else if (agentResponse.intent === 'book_appointment' && agentResponse.visitType) {
    const queue = window.ClinicDB.getTodayQueue();
    const alreadyWaiting = queue.find(v => v.patient_phone === phone && v.status !== 'Completed');
    
    if (!alreadyWaiting) {
      // Register patient first just in case
      const name = activeProfile ? activeProfile.name : "Online Patient";
      window.ClinicDB.addPatient(phone, name, 'Online');
      
      // Add Visit (Even token sequence automatically calculated in db.js)
      const visit = window.ClinicDB.addVisit(phone, agentResponse.visitType, 'Online');
      
      showToast(
        "Online Booking Confirmed!", 
        `Assigned Even Token #${visit.calculated_token_number} to ${name}. Added to Doctor Queue.`, 
        "primary"
      );
      
      // Send WhatsApp confirmation card
      sendPatientWhatsAppNotification(phone, name, visit.calculated_token_number, agentResponse.visitType, true);
      renderAll();
    }
  }
}

// WhatsApp Sandbox Interactive Reply Button payload handler
function handleWhatsAppBotAction(phone, action) {
  processWhatsAppInput(action, phone, true);
}

// --- DASHBOARD A: RECEPTIONIST DESK logic ---

function selectVisitCategory(type) {
  selectedVisitType = type;
  document.querySelectorAll('#panel-receptionist .custom-option').forEach(opt => opt.classList.remove('selected'));
  if (type === 'Fresh Paid Consultation') {
    document.getElementById('option-fresh').classList.add('selected');
  } else {
    document.getElementById('option-review').classList.add('selected');
  }
}

function handleReceptionistSubmit(e) {
  e.preventDefault();
  
  const phoneInput = document.getElementById('rc-phone');
  const nameInput = document.getElementById('rc-name');
  
  const phone = phoneInput.value.trim();
  const name = nameInput.value.trim();
  
  try {
    // 1. Register / Update Patient
    window.ClinicDB.addPatient(phone, name, 'Walk-In');
    
    // 2. Add to WhatsApp Sandbox mock profiles list so they get alerts and become fully interactable!
    addPatientToSandboxProfiles(phone, name, 'Walk-In Patient');
    
    // 3. Add Visit (Odd token sequence rule handled automatically in db.js)
    const visit = window.ClinicDB.addVisit(phone, selectedVisitType, 'Walk-In');
    
    // 4. Send Simulated WhatsApp notification message
    sendPatientWhatsAppNotification(phone, name, visit.calculated_token_number, selectedVisitType, false);
    
    // Reset inputs
    phoneInput.value = '';
    nameInput.value = '';
    
    showToast(`Walk-In Added!`, `Token #${visit.calculated_token_number} assigned to ${name}. SMS notification pushed!`);
    renderAll();
  } catch (error) {
    showToast("Error", error.message, "danger");
  }
}

function renderReceptionistQueue() {
  const queue = window.ClinicDB.getTodayQueue();
  const body = document.getElementById('receptionist-queue-body');
  const countText = document.getElementById('receptionist-queue-count');
  const currentToken = window.ClinicDB.getCurrentActiveToken();
  const currentTokenLabel = currentToken > 0 ? `#${currentToken}` : "None";
  
  if (countText) {
    countText.innerHTML = `${queue.length} Patient${queue.length === 1 ? '' : 's'} Active Today | <span style="color: var(--primary); font-weight: 600;">Current Active Token: ${currentTokenLabel}</span>`;
  }
  
  if (queue.length === 0) {
    body.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2rem;">No active entries in the queue today.</td></tr>`;
    return;
  }

  body.innerHTML = queue.map(v => {
    const formattedTime = new Date(v.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const isOdd = v.calculated_token_number % 2 !== 0;
    const tokenClass = isOdd ? 'token-odd' : 'token-even';
    const sourceBadge = v.patient_origin === 'Walk-In' ? 'badge-walkin' : 'badge-online';
    
    let statusClass = 'badge-waiting';
    let dotClass = 'dot-waiting';
    if (v.status === 'In-Consultation') {
      statusClass = 'badge-consulting';
      dotClass = 'dot-consulting';
    } else if (v.status === 'Completed') {
      statusClass = 'badge-completed';
      dotClass = 'dot-completed';
    }

    // Guardrail Alert
    const guardrailCell = v.guardrail_flag === 'Requires Human Intervention' 
      ? `<span class="badge badge-danger">⚠️ Human Review Needed</span>` 
      : `<span class="badge ${statusClass}"><span class="dot ${dotClass}"></span>${v.status}</span>`;

    // Pay-on-Arrival billing badge
    const paymentCell = v.payment_status === 'Paid'
      ? `<span class="badge badge-completed">✓ Paid</span>`
      : `<span class="badge badge-danger">Unpaid (Pay-on-Arrival)</span>`;

    // Receptionist action panel
    const actionButton = v.guardrail_flag === 'Requires Human Intervention'
      ? `<button class="btn-small btn-action-resolve" onclick="resolveHumanIntervention(${v.visit_id})">Resolve Alert</button>`
      : (v.payment_status === 'Unpaid'
        ? `<button class="btn-small btn-action-start" onclick="confirmVisitPayment(${v.visit_id})">Collect UPI/Cash</button>`
        : `<span style="color: var(--status-completed); font-size: 0.75rem; font-weight: 600;">Paid ✓</span>`);

    return `
      <tr>
        <td><div class="token-circle ${tokenClass}">${v.calculated_token_number}</div></td>
        <td><strong>${v.patient_name}</strong></td>
        <td>${v.patient_phone}</td>
        <td><span class="badge ${sourceBadge}">${v.patient_origin}</span></td>
        <td>
          <span style="font-weight: 500; display:block;">${v.visit_type}</span>
          <span style="display:block; margin-top:2px;">${paymentCell}</span>
        </td>
        <td>${formattedTime}</td>
        <td>${guardrailCell}</td>
        <td>${actionButton}</td>
      </tr>
    `;
  }).join('');
}

function resolveHumanIntervention(visitId) {
  window.ClinicDB.updateVisitGuardrail(visitId, 'Normal');
  showToast("Alert Resolved", "Human intervention flag removed. Returning patient to normal status.", "primary");
  renderAll();
}

function confirmVisitPayment(visitId) {
  window.ClinicDB.confirmPayment(visitId);
  
  const visits = window.ClinicDB.getVisits();
  const visit = visits.find(v => v.visit_id === visitId);
  const patients = window.ClinicDB.getPatients();
  const patient = visit ? patients.find(p => p.phone_number === visit.patient_phone) : null;
  const name = patient ? patient.name : "Patient";
  
  showToast("Payment Cleared", `Fee collected for ${name}. Token #${visit ? visit.calculated_token_number : visitId} is now cleared!`, "primary");
  
  if (visit) {
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (!mockWhatsAppChats[visit.patient_phone]) {
      mockWhatsAppChats[visit.patient_phone] = [];
    }
    
    mockWhatsAppChats[visit.patient_phone].push({
      sender: 'AI',
      text: `✅ <strong>Payment Confirmation:</strong><br>Thank you! Your payment for Token <strong>#${visit.calculated_token_number}</strong> has been received and verified physically by our front desk. The doctor will call you shortly!`,
      time: nowStr
    });
    
    if (currentPatientPhone === visit.patient_phone) {
      renderWhatsAppChatThread();
    }
  }
  
  renderAll();
}

// --- DASHBOARD B: DOCTOR PORTAL logic ---

function renderDoctorDashboard() {
  // Get Metrics
  const metrics = window.ClinicDB.getMetrics();
  document.getElementById('metric-inbound').innerText = metrics.totalInbound;
  document.getElementById('metric-paid').innerText = metrics.totalFreshPaid;
  document.getElementById('metric-free').innerText = metrics.activeFreeReviews;
  document.getElementById('metric-conversions').innerText = metrics.expiredConversions;

  // Get Today's Queue for Workspace Columns
  const queue = window.ClinicDB.getTodayQueue();
  const waitingCol = document.getElementById('col-waiting-list');
  const consultingCol = document.getElementById('col-consultation-list');
  const completedCol = document.getElementById('col-completed-list');

  // Filter and strictly sort lists by Token Number ASC (incremental hierarchy)
  const waitingVisits = queue.filter(v => v.status === 'Waiting').sort((a, b) => a.calculated_token_number - b.calculated_token_number);
  const consultingVisits = queue.filter(v => v.status === 'In-Consultation').sort((a, b) => a.calculated_token_number - b.calculated_token_number);
  const completedVisits = queue.filter(v => v.status === 'Completed').sort((a, b) => a.calculated_token_number - b.calculated_token_number);

  // Update headers count badge
  document.getElementById('count-waiting').innerText = waitingVisits.length;
  document.getElementById('count-consultation').innerText = consultingVisits.length;
  document.getElementById('count-completed').innerText = completedVisits.length;

  // RENDER COLUMNS
  waitingCol.innerHTML = renderDoctorCards(waitingVisits, 'Waiting');
  consultingCol.innerHTML = renderDoctorCards(consultingVisits, 'In-Consultation');
  completedCol.innerHTML = renderDoctorCards(completedVisits, 'Completed');
}

function renderDoctorCards(visits, colType) {
  if (visits.length === 0) {
    return `<div style="text-align: center; color: var(--text-muted); padding: 2rem; font-size: 0.8rem;">Empty</div>`;
  }

  return visits.map(v => {
    const isOdd = v.calculated_token_number % 2 !== 0;
    const tokenClass = isOdd ? 'token-odd' : 'token-even';
    const originLabel = v.patient_origin === 'Walk-In' ? 'Walk-In' : 'AI Online';
    
    // Actions based on state
    let actionButtons = '';
    if (colType === 'Waiting') {
      actionButtons = `<button class="btn-small btn-action-start" onclick="transitionVisitStatus(${v.visit_id}, 'In-Consultation')">Start Consultation</button>`;
    } else if (colType === 'In-Consultation') {
      actionButtons = `<button class="btn-small btn-action-complete" onclick="transitionVisitStatus(${v.visit_id}, 'Completed')">Complete Visit</button>`;
    } else {
      actionButtons = `<span style="color: var(--status-completed); font-size: 0.75rem; font-weight:600;">Finished ✓</span>`;
    }

    const alertClass = v.guardrail_flag === 'Requires Human Intervention' ? 'alert-card' : '';
    const alertLabel = v.guardrail_flag === 'Requires Human Intervention' 
      ? `<div style="color: var(--status-danger); font-size: 0.75rem; font-weight: 700; margin-top: 0.25rem;">⚠️ HUMAN ESCALATION ALERT</div>`
      : '';

    return `
      <div class="patient-card ${alertClass}">
        <div class="patient-card-header">
          <span class="patient-card-name">${v.patient_name}</span>
          <div class="token-circle ${tokenClass}">${v.calculated_token_number}</div>
        </div>
        <div class="patient-card-meta">
          <div>Phone: ${v.patient_phone}</div>
          <div>Type: <strong>${v.visit_type}</strong></div>
          <div>Origin: ${originLabel}</div>
          ${alertLabel}
        </div>
        <div class="patient-card-actions">
          ${actionButtons}
        </div>
      </div>
    `;
  }).join('');
}

function transitionVisitStatus(visitId, status) {
  window.ClinicDB.updateVisitStatus(visitId, status);
  showToast(`Queue Updated!`, `Visit transitioned to ${status}.`);
  renderAll();
}

// --- DASHBOARD C: WHATSAPP SANDBOX logic ---

function initWhatsAppHistories() {
  // Preset some realistic WhatsApp history conversations matching their profile scenarios
  
  // 1. Lakshmi (Registered 8 days ago - review eligible)
  mockWhatsAppChats['9989012345'] = [
    { sender: 'AI', text: "Hello Dr. Lakshmi Reddy! FluidClinic AI Suite ki swagatham. How can I help you today?", time: "10:15 AM" },
    { sender: 'user', text: "doctor unnaara", time: "10:16 AM" },
    { sender: 'AI', text: "Yes, doctor clinic lo unnaaru. Morning 9 AM to 1 PM and Evening 4 PM to 8 PM varaku untaaru. Book a token now?", time: "10:16 AM" },
    { sender: 'user', text: "appointment kaavali review eppudu", time: "10:17 AM" },
    { sender: 'AI', text: "Mee primary consultation completed date May 15. Idi 10 days complementary limit lo undi (8 days ago). System marks this as 'Complimentary Review'. Even token book chesthunanu, please confirm.", time: "10:17 AM" }
  ];

  // 2. Vijay (Registered 5 days ago - review eligible)
  mockWhatsAppChats['9123456789'] = [
    { sender: 'AI', text: "Namaste Vijay Kumar! Welcome to FluidClinic AI. How can I assist you?", time: "02:00 PM" }
  ];

  // 3. Srikanth Rao (Registered 15 days ago - expired)
  mockWhatsAppChats['9848022338'] = [
    { sender: 'AI', text: "Hello Srikanth Rao! FluidClinic AI Suite ki swagatham.", time: "09:30 AM" },
    { sender: 'user', text: "review eppudu", time: "09:31 AM" },
    { sender: 'AI', text: "Your complimentary 10-day review period has expired. Let's arrange a fresh paid consultation tracking token for you. Shall we book it?", time: "09:31 AM" }
  ];

  // 4. New Patient
  mockWhatsAppChats['9550123456'] = [
    { sender: 'AI', text: "Namaste! Welcome to FluidClinic AI. System indicates you are a new patient. Direct check-ups book cheyadaniki patient phone number and name provide cheyandi.", time: "06:12 PM" }
  ];
}

function renderWhatsAppProfileChips() {
  const container = document.getElementById('whatsapp-profile-chips');
  
  container.innerHTML = mockProfiles.map(p => {
    const isActive = p.phone === currentPatientPhone;
    return `
      <div class="profile-chip ${isActive ? 'active' : ''}" onclick="selectWhatsAppProfile('${p.phone}')">
        <strong>${p.name}</strong> (${p.phone})<br>
        <span style="font-size: 0.65rem; opacity: 0.85;">${p.desc}</span>
      </div>
    `;
  }).join('');
}

function selectWhatsAppProfile(phone) {
  currentPatientPhone = phone;
  
  // Set header details
  const profile = mockProfiles.find(p => p.phone === phone);
  document.getElementById('wa-header-name').innerText = profile.name;
  document.getElementById('wa-header-avatar').innerText = profile.name[0];
  
  renderWhatsAppProfileChips();
  renderWhatsAppChatThread();
}

function renderWhatsAppChatThread() {
  const thread = document.getElementById('wa-chat-thread');
  const chatHistory = mockWhatsAppChats[currentPatientPhone] || [];
  
  if (chatHistory.length === 0) {
    thread.innerHTML = `<div style="text-align: center; color: #8696a0; padding: 2rem; font-size: 0.8rem;">No messages yet. Send a message to start chatting!</div>`;
    return;
  }

  thread.innerHTML = chatHistory.map(m => {
    const alignClass = m.sender === 'user' ? 'wa-msg-out' : 'wa-msg-in';
    
    // Check if it has interactive buttons (from cron reminder)
    let buttonHtml = '';
    if (m.interactiveButton) {
      buttonHtml = `<button class="wa-interactive-btn" onclick="handleInteractiveWhatsAppButton('${m.interactiveButton.phone}', '${m.interactiveButton.type}')">${m.interactiveButton.label}</button>`;
    }

    return `
      <div class="wa-msg ${alignClass}">
        <div>${m.text}</div>
        ${buttonHtml}
        <span class="wa-time">${m.time}</span>
      </div>
    `;
  }).join('');

  // Scroll to bottom
  thread.scrollTop = thread.scrollHeight;
}

async function handleWhatsAppSend(e) {
  e.preventDefault();
  
  const inputEl = document.getElementById('wa-message-input');
  const text = inputEl.value.trim();
  if (!text) return;
  
  inputEl.value = '';
  await processWhatsAppInput(text, currentPatientPhone, false);
}

// Handle Interactive button clicks inside WhatsApp messages
function handleInteractiveWhatsAppButton(phone, visitType) {
  const profile = mockProfiles.find(p => p.phone === phone);
  const name = profile ? profile.name : "Online Patient";
  
  try {
    // Add Visit (Even sequence, tag AI Online)
    const visit = window.ClinicDB.addVisit(phone, visitType, 'Online');
    
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    // User clicks button reply in thread
    mockWhatsAppChats[phone].push({
      sender: 'user',
      text: `Confirming appointment: ${visitType}`,
      time: nowStr
    });
    
    // Send automated WhatsApp confirmation card
    sendPatientWhatsAppNotification(phone, name, visit.calculated_token_number, visitType, true);

    showToast("Review Booked via Cron Alert!", `Token #${visit.calculated_token_number} successfully registered for ${name}. SMS notification pushed!`);
    renderWhatsAppChatThread();
    renderAll();
  } catch (error) {
    showToast("Booking Error", error.message, "danger");
  }
}

// --- CONFIG PANEL & CRON SIMULATOR logic ---

function loadConfigForm() {
  const config = window.ClinicDB.getConfig();
  document.getElementById('cfg-fee').value = config.consultationFee;
  document.getElementById('cfg-apikey').value = config.geminiApiKey || '';
  document.getElementById('cfg-model').value = config.modelName || 'gemini-1.5-flash';
  
  // Dynamic White-Label Brand Configurations
  document.getElementById('cfg-clinic-name').value = config.clinicName;
  document.getElementById('cfg-clinic-initials').value = config.clinicInitials;
  document.getElementById('cfg-clinic-location').value = config.clinicLocation;
  document.getElementById('cfg-clinic-color').value = config.clinicPrimaryColor;
  document.getElementById('cfg-clinic-pin').value = config.clinicPin;
}

function handleConfigSubmit(e) {
  e.preventDefault();
  
  const fee = parseInt(document.getElementById('cfg-fee').value);
  const apiKey = document.getElementById('cfg-apikey').value.trim();
  const model = document.getElementById('cfg-model').value;
  
  // Custom Dynamic Branding settings
  const clinicName = document.getElementById('cfg-clinic-name').value.trim();
  const clinicInitials = document.getElementById('cfg-clinic-initials').value.trim();
  const clinicLocation = document.getElementById('cfg-clinic-location').value.trim();
  const clinicColor = document.getElementById('cfg-clinic-color').value;
  const clinicPin = document.getElementById('cfg-clinic-pin').value.trim();
  
  const config = {
    consultationFee: fee,
    geminiApiKey: apiKey,
    modelName: model,
    clinicName: clinicName,
    clinicInitials: clinicInitials,
    clinicLocation: clinicLocation,
    clinicPrimaryColor: clinicColor,
    clinicPin: clinicPin,
    outOfOfficeDates: []
  };
  
  window.ClinicDB.saveConfig(config);
  showToast("Branding & Config Saved", "Dynamic white-label settings and clinic configurations updated successfully.", "primary");
  
  // Force rebranding update and redraw UI
  applyDynamicBranding();
  renderAll();
}

// Visual 7-day automated Cron Trigger simulation
function triggerSevenDayCron() {
  // Find patients eligible for 7-day follow-up. 
  // Let's look for Lakshmi (Registered 8 days ago) and Vijay (Registered 5 days ago)
  // Lakshmi is perfectly at 8 days ago and has no active/completed review today!
  // Let's trigger a push text to her WhatsApp history!
  
  const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const phone = '9989012345'; // Lakshmi Reddy
  
  // Append automated cron alert message in her chat thread
  if (!mockWhatsAppChats[phone]) {
    mockWhatsAppChats[phone] = [];
  }
  
  mockWhatsAppChats[phone].push({
    sender: 'AI',
    text: "📢 <strong>Auto-Reminder (Day 7 Follow-up):</strong> Hi Dr. Lakshmi Reddy! It has been 8 days since your fresh primary checkup. Book your complimentary follow-up review token within the next 2 days before the 10-day period expires on Day 10! Click below to book instantly:",
    time: nowStr,
    interactiveButton: {
      phone: phone,
      type: 'Complimentary Review',
      label: 'Book Free Follow-up Review Token'
    }
  });

  showToast("Cron Task Triggered", "7-Day review reminder broadcasted to eligible patients WhatsApp chat threads!", "primary");
  
  // If user is currently looking at Lakshmi's chat, re-render immediately
  if (currentPatientPhone === phone) {
    renderWhatsAppChatThread();
  }
}

// --- END OF DAY RECONCILIATION & DASHBOARD RESET ---
function triggerEodClose() {
  const queue = window.ClinicDB.getTodayQueue();
  if (queue.length === 0) {
    showToast("No Active Transactions", "There are no transactions registered today to back up or archive.", "danger");
    return;
  }
  
  // 1. Generate Backup Data Payload
  const backupData = window.ClinicDB.getDailyBackupData();
  
  // 2. Convert to human-readable, beautifully structured CSV (compatible with Excel & Google Sheets)
  let csvContent = "FluidClinic AI Suite - Daily Shift Reconciliation Report\r\n";
  csvContent += `Report Date,${backupData.backupDate}\r\n`;
  csvContent += `Clinic Name,"${backupData.clinicName.replace(/"/g, '""')}"\r\n`;
  csvContent += `Clinic Location,"${backupData.clinicLocation.replace(/"/g, '""')}"\r\n\r\n`;
  
  csvContent += "METRICS SUMMARY\r\n";
  csvContent += `Total Inbound Patients,${backupData.metrics.totalInbound}\r\n`;
  csvContent += `Total Fresh Paid Consultations,${backupData.metrics.totalFreshPaid}\r\n`;
  csvContent += `Total Complimentary Reviews,${backupData.metrics.totalComplimentaryReviews}\r\n`;
  csvContent += `Total Consultation Revenue Collected (₹),${backupData.metrics.totalRevenue}\r\n\r\n`;
  
  csvContent += "DAILY PATIENT VISIT TIMELINE LOGS\r\n";
  csvContent += "Token Number,Patient Name,Phone Number,Booking Origin,Visit Type,Payment Status,Consultation Status,Registered Time\r\n";
  
  backupData.visits.forEach(v => {
    const formattedTime = new Date(v.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const safeName = v.patient_name.replace(/"/g, '""');
    csvContent += `${v.calculated_token_number},"${safeName}",${v.patient_phone},${v.patient_origin},"${v.visit_type}",${v.payment_status},${v.status},${formattedTime}\r\n`;
  });
  
  // 3. Trigger secure browser-native file download of the CSV spreadsheet
  const dateStr = new Date().toISOString().split('T')[0];
  const filename = `FluidClinic_DailyBackup_${dateStr}.csv`;
  
  // Prepended UTF-8 BOM (\ufeff) guarantees Microsoft Excel reads accents and commas flawlessly
  const blob = new Blob(["\ufeff" + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  // 4. Clear today's queue from the live active lists (archive them to yesterday)
  const archivedCount = window.ClinicDB.forceCloseClinicDay();
  
  // 5. Force re-render of all dashboards to reflect fresh slate
  renderAll();
  
  // 6. Toast success notification
  showToast(
    "Day Shift Closed & Reset", 
    `Successfully archived ${archivedCount} transactions and downloaded Excel CSV report. Active tokens reset fresh!`, 
    "primary"
  );
}

// --- UTILITIES: TOAST POPUPS ---
function showToast(title, body, type = 'primary') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  
  toast.className = `toast ${type === 'danger' ? 'toast-danger' : ''}`;
  toast.innerHTML = `
    <div class="toast-header">
      <span>${type === 'danger' ? '🚨' : '✨'}</span>
      <span>${title}</span>
    </div>
    <div class="toast-body">${body}</div>
  `;
  
  container.appendChild(toast);
  
  // Animate slide-out and remove
  setTimeout(() => {
    toast.style.transform = 'translateX(120%)';
    toast.style.transition = 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
    setTimeout(() => {
      container.removeChild(toast);
    }, 400);
  }, 4000);
}
