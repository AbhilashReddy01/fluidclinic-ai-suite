/**
 * FluidClinic AI Suite - Database Engine
 * Implements a local relational database using localStorage.
 * Fields match the specification exactly:
 * - PATIENT RECORDS: Phone Number (PK), Name, Origin Type (Walk-In or Online), Registration Timestamp.
 * - VISIT LOGS: Visit ID (PK), Patient Phone, Visit Type (Fresh Consultation or Review), Calculated Token Number, Status (Waiting, In-Consultation, Completed), Created_At Date, Guardrail Flag.
 */

class ClinicDatabase {
  constructor() {
    this.storageKeys = {
      patients: 'fluidclinic_patients',
      visits: 'fluidclinic_visits',
      config: 'fluidclinic_config'
    };
    this.initDatabase();
  }

  initDatabase() {
    if (!localStorage.getItem(this.storageKeys.patients)) {
      localStorage.setItem(this.storageKeys.patients, JSON.stringify([]));
    }
    if (!localStorage.getItem(this.storageKeys.visits)) {
      localStorage.setItem(this.storageKeys.visits, JSON.stringify([]));
    }
    if (!localStorage.getItem(this.storageKeys.config)) {
      // Default configurations with clinical luxury branding elements & PIN passcode security
      const defaultConfig = {
        consultationFee: 600,
        outOfOfficeDates: [],
        geminiApiKey: '',
        modelName: 'gemini-1.5-flash',
        clinicName: 'FluidClinic AI Suite',
        clinicInitials: 'FC',
        clinicLocation: 'Hyderabad Clinic Hub',
        clinicPrimaryColor: '#0f766e',
        clinicPin: '1234'
      };
      localStorage.setItem(this.storageKeys.config, JSON.stringify(defaultConfig));
    }
  }

  // --- CONFIGURATION API ---
  getConfig() {
    const config = JSON.parse(localStorage.getItem(this.storageKeys.config)) || {};
    // Ensure all dynamic white-label and security settings are merged safely
    const defaults = {
      consultationFee: 600,
      outOfOfficeDates: [],
      geminiApiKey: '',
      modelName: 'gemini-1.5-flash',
      clinicName: 'FluidClinic AI Suite',
      clinicInitials: 'FC',
      clinicLocation: 'Hyderabad Clinic Hub',
      clinicPrimaryColor: '#0f766e',
      clinicPin: '1234'
    };
    return { ...defaults, ...config };
  }

  saveConfig(config) {
    localStorage.setItem(this.storageKeys.config, JSON.stringify(config));
  }

  // --- PATIENTS API ---
  getPatients() {
    return JSON.parse(localStorage.getItem(this.storageKeys.patients));
  }

  getPatient(phone) {
    const patients = this.getPatients();
    return patients.find(p => p.phone_number === phone.trim()) || null;
  }

  addPatient(phone, name, originType) {
    const cleanPhone = phone.trim();
    const patients = this.getPatients();
    
    // Check if patient already exists
    let patient = patients.find(p => p.phone_number === cleanPhone);
    if (!patient) {
      patient = {
        phone_number: cleanPhone,
        name: name.trim(),
        origin_type: originType, // 'Walk-In' or 'Online'
        registration_timestamp: new Date().toISOString()
      };
      patients.push(patient);
      localStorage.setItem(this.storageKeys.patients, JSON.stringify(patients));
    }
    return patient;
  }

  // --- VISITS API ---
  getVisits() {
    return JSON.parse(localStorage.getItem(this.storageKeys.visits));
  }

  // Generate dynamic tokens
  // ODD for Walk-In, EVEN for AI Online
  getNextToken(originType) {
    const visits = this.getVisits();
    
    // Filter visits created today
    const todayStr = new Date().toDateString();
    const todayVisits = visits.filter(v => new Date(v.created_at).toDateString() === todayStr);

    if (originType === 'Walk-In') {
      const oddTokens = todayVisits
        .map(v => v.calculated_token_number)
        .filter(t => t % 2 !== 0);
      return oddTokens.length > 0 ? Math.max(...oddTokens) + 2 : 1;
    } else {
      // AI Online
      const evenTokens = todayVisits
        .map(v => v.calculated_token_number)
        .filter(t => t % 2 === 0);
      return evenTokens.length > 0 ? Math.max(...evenTokens) + 2 : 2;
    }
  }

  addVisit(phone, visitType, originType) {
    const cleanPhone = phone.trim();
    const patient = this.getPatient(cleanPhone);
    if (!patient) {
      throw new Error(`Patient with phone number ${cleanPhone} is not registered.`);
    }

    const visits = this.getVisits();
    const nextToken = this.getNextToken(originType);
    
    // Online paid visits require pay-on-arrival (initially Unpaid)
    // Complimentary reviews and walk-ins default to Paid
    const paymentStatus = (originType === 'Online' && visitType !== 'Complimentary Review') ? 'Unpaid' : 'Paid';

    const newVisit = {
      visit_id: visits.length > 0 ? Math.max(...visits.map(v => v.visit_id)) + 1 : 1,
      patient_phone: cleanPhone,
      visit_type: visitType, // 'Fresh Paid Consultation', 'Complimentary Review', 'Paid Consultation'
      calculated_token_number: nextToken,
      status: 'Waiting', // 'Waiting', 'In-Consultation', 'Completed'
      payment_status: paymentStatus, // 'Paid', 'Unpaid' (Pay-on-Arrival)
      guardrail_flag: 'Normal', // 'Normal', 'Requires Human Intervention'
      created_at: new Date().toISOString()
    };

    visits.push(newVisit);
    localStorage.setItem(this.storageKeys.visits, JSON.stringify(visits));
    return newVisit;
  }

  updateVisitStatus(visitId, status) {
    const visits = this.getVisits();
    const visit = visits.find(v => v.visit_id === parseInt(visitId));
    if (visit) {
      visit.status = status;
      localStorage.setItem(this.storageKeys.visits, JSON.stringify(visits));
    }
    return visit;
  }

  confirmPayment(visitId) {
    const visits = this.getVisits();
    const visit = visits.find(v => v.visit_id === parseInt(visitId));
    if (visit) {
      visit.payment_status = 'Paid';
      localStorage.setItem(this.storageKeys.visits, JSON.stringify(visits));
    }
    return visit;
  }

  updateVisitGuardrail(visitId, flag) {
    const visits = this.getVisits();
    const visit = visits.find(v => v.visit_id === parseInt(visitId));
    if (visit) {
      visit.guardrail_flag = flag;
      localStorage.setItem(this.storageKeys.visits, JSON.stringify(visits));
    }
    return visit;
  }

  // --- QUERY & METRICS API ---

  // Get Today's Merged Queue - sorted chronologically by creation timestamp
  getTodayQueue() {
    const todayStr = new Date().toDateString();
    const visits = this.getVisits();
    const patients = this.getPatients();

    return visits
      .filter(v => new Date(v.created_at).toDateString() === todayStr)
      .map(v => {
        const patient = patients.find(p => p.phone_number === v.patient_phone);
        return {
          ...v,
          patient_name: patient ? patient.name : 'Unknown Patient',
          patient_origin: (v.calculated_token_number % 2 === 0) ? 'Online' : 'Walk-In'
        };
      })
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  }

  // Get Last Consultation date for a patient (used for 10-day review rule)
  getLastConsultation(phone) {
    const visits = this.getVisits();
    const cleanPhone = phone.trim();

    // Find all completed fresh consultations for this patient
    const userConsultations = visits
      .filter(v => v.patient_phone === cleanPhone && 
                   v.visit_type === 'Fresh Paid Consultation' && 
                   v.status === 'Completed')
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); // Latest first

    return userConsultations.length > 0 ? userConsultations[0] : null;
  }

  // Get core metrics dashboard
  getMetrics() {
    const visits = this.getVisits();
    const patients = this.getPatients();
    const todayStr = new Date().toDateString();

    const todayVisits = visits.filter(v => new Date(v.created_at).toDateString() === todayStr);

    // 1. Total Inbound Patients Today
    const totalInbound = todayVisits.length;

    // 2. Total Fresh Paid Consultations Today
    const totalFreshPaid = todayVisits.filter(v => v.visit_type === 'Fresh Paid Consultation').length;

    // 3. Active Free Reviews (Waiting or In-Consultation)
    const activeFreeReviews = todayVisits.filter(v => 
      v.visit_type === 'Complimentary Review' && 
      (v.status === 'Waiting' || v.status === 'In-Consultation')
    ).length;

    // 4. Expired-to-Paid Conversions
    // A conversion is when a user has an expired follow-up (> 10 days) and registers for a paid consultation
    // Let's count how many 'Paid Consultation' visits exist in total history where the patient had a prior expired review period.
    let expiredConversions = 0;
    const allPaidConsultations = visits.filter(v => v.visit_type === 'Paid Consultation');
    
    allPaidConsultations.forEach(v => {
      // Find previous fresh completed consultation
      const priorConsults = visits.filter(p => 
        p.patient_phone === v.patient_phone && 
        p.visit_type === 'Fresh Paid Consultation' && 
        p.status === 'Completed' && 
        new Date(p.created_at) < new Date(v.created_at)
      ).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      if (priorConsults.length > 0) {
        const lastConsult = priorConsults[0];
        const diffTime = Math.abs(new Date(v.created_at) - new Date(lastConsult.created_at));
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays > 10) {
          expiredConversions++;
        }
      }
    });

    return {
      totalInbound,
      totalFreshPaid,
      activeFreeReviews,
      expiredConversions
    };
  }

  // Get current active token currently in consultation
  getCurrentActiveToken() {
    const visits = this.getVisits();
    const todayStr = new Date().toDateString();
    const todayVisits = visits.filter(v => new Date(v.created_at).toDateString() === todayStr);

    const active = todayVisits.find(v => v.status === 'In-Consultation');
    if (active) {
      return active.calculated_token_number;
    }
    
    // Find the latest completed token today
    const completed = todayVisits
      .filter(v => v.status === 'Completed')
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      
    if (completed.length > 0) {
      return completed[0].calculated_token_number;
    }
    
    return 0; // No active/completed tokens yet today
  }

  // Calculate waiting patients ahead of a specific visit's registration timestamp
  getWaitingAheadCount(createdAtStr) {
    const visits = this.getVisits();
    const todayStr = new Date().toDateString();
    const targetTime = new Date(createdAtStr);

    return visits.filter(v => 
      new Date(v.created_at).toDateString() === todayStr &&
      v.status === 'Waiting' &&
      new Date(v.created_at) < targetTime
    ).length;
  }

  // Compile today's transactions and visited patients into a daily archive backup payload
  getDailyBackupData() {
    const todayQueue = this.getTodayQueue();
    const patients = this.getPatients();
    const config = this.getConfig();
    
    // Filter patients who had visits today
    const activePatientPhones = [...new Set(todayQueue.map(v => v.patient_phone))];
    const activePatients = patients.filter(p => activePatientPhones.includes(p.phone_number));
    
    // Calculate total consultation collections/revenue for today
    const freshPaidCount = todayQueue.filter(v => v.visit_type === 'Fresh Paid Consultation' && v.payment_status === 'Paid').length;
    const paidConsultCount = todayQueue.filter(v => v.visit_type === 'Paid Consultation' && v.payment_status === 'Paid').length;
    const totalPaidVisits = freshPaidCount + paidConsultCount;
    const totalRevenue = totalPaidVisits * config.consultationFee;
    
    return {
      backupDate: new Date().toISOString().split('T')[0],
      clinicName: config.clinicName,
      clinicLocation: config.clinicLocation,
      metrics: {
        totalInbound: todayQueue.length,
        totalFreshPaid: freshPaidCount,
        totalComplimentaryReviews: todayQueue.filter(v => v.visit_type === 'Complimentary Review').length,
        totalRevenue: totalRevenue
      },
      visits: todayQueue,
      patients: activePatients
    };
  }

  // Force close today's shift: transition waiting/consulting visits to Completed and move timestamps to yesterday
  forceCloseClinicDay() {
    const visits = this.getVisits();
    const todayStr = new Date().toDateString();
    let modifiedCount = 0;
    
    const updatedVisits = visits.map(v => {
      if (new Date(v.created_at).toDateString() === todayStr) {
        modifiedCount++;
        // Auto-complete any active/waiting visits
        let status = v.status;
        if (status === 'Waiting' || status === 'In-Consultation') {
          status = 'Completed';
        }
        
        // Subtract 25 hours to push historical date to yesterday, resetting the active token tracker
        const originalDate = new Date(v.created_at);
        const yesterdayDate = new Date(originalDate.getTime() - 25 * 60 * 60 * 1000);
        
        return {
          ...v,
          status: status,
          created_at: yesterdayDate.toISOString()
        };
      }
      return v;
    });
    
    localStorage.setItem(this.storageKeys.visits, JSON.stringify(updatedVisits));
    return modifiedCount;
  }


  // Seed initial mock data so the clinic is populated and ready to showcase
  seedMockData() {
    const patients = this.getPatients();
    const visits = this.getVisits();

    if (patients.length > 0 || visits.length > 0) return; // Already seeded or used

    console.log("Seeding FluidClinic mock database...");

    const mockPatients = [
      { phone_number: '9848022338', name: 'Srikanth Rao', origin_type: 'Walk-In', registration_timestamp: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString() },
      { phone_number: '9989012345', name: 'Dr. Lakshmi Reddy', origin_type: 'Online', registration_timestamp: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString() },
      { phone_number: '9123456789', name: 'Vijay Kumar', origin_type: 'Walk-In', registration_timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() },
      { phone_number: '9876543210', name: 'Ananya Naidu', origin_type: 'Online', registration_timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() }
    ];

    const mockVisits = [
      // Srikanth: Fresh consult 15 days ago (completed)
      {
        visit_id: 1,
        patient_phone: '9848022338',
        visit_type: 'Fresh Paid Consultation',
        calculated_token_number: 1,
        status: 'Completed',
        guardrail_flag: 'Normal',
        created_at: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString()
      },
      // Lakshmi: Fresh consult 8 days ago (completed)
      {
        visit_id: 2,
        patient_phone: '9989012345',
        visit_type: 'Fresh Paid Consultation',
        calculated_token_number: 2,
        status: 'Completed',
        guardrail_flag: 'Normal',
        created_at: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString()
      },
      // Vijay: Fresh consult 5 days ago (completed)
      {
        visit_id: 3,
        patient_phone: '9123456789',
        visit_type: 'Fresh Paid Consultation',
        calculated_token_number: 3,
        status: 'Completed',
        guardrail_flag: 'Normal',
        created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
      },
      // Srikanth: booked a Paid Consultation today because review expired (conversions test)
      {
        visit_id: 4,
        patient_phone: '9848022338',
        visit_type: 'Paid Consultation',
        calculated_token_number: 2,
        status: 'Waiting',
        guardrail_flag: 'Normal',
        created_at: new Date().toISOString()
      },
      // Ananya: Fresh consultation today (Walk-in)
      {
        visit_id: 5,
        patient_phone: '9876543210',
        visit_type: 'Fresh Paid Consultation',
        calculated_token_number: 1,
        status: 'Waiting',
        guardrail_flag: 'Normal',
        created_at: new Date(Date.now() - 10000).toISOString()
      }
    ];

    localStorage.setItem(this.storageKeys.patients, JSON.stringify(mockPatients));
    localStorage.setItem(this.storageKeys.visits, JSON.stringify(mockVisits));
    console.log("Mock database seeding complete!");
  }
}

// Make globally available
window.ClinicDB = new ClinicDatabase();
// Seed initial data
window.ClinicDB.seedMockData();
