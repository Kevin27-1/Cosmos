import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin SDK
const projectId = process.env.FIREBASE_PROJECT_ID || 'cosmos-sports-d68e9';
const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

let firestoreDb;

if (serviceAccountJson) {
  const serviceAccount = JSON.parse(serviceAccountJson);
  if (getApps().length === 0) {
    initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.project_id
    });
  }
} else {
  if (getApps().length === 0) {
    initializeApp({ projectId });
  }
}

firestoreDb = getFirestore();

const dbPath = path.join(__dirname, 'turf.db');
const sqliteDb = new sqlite3.Database(dbPath);

const getSqliteRows = (sql) => {
  return new Promise((resolve, reject) => {
    sqliteDb.all(sql, [], (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });
};

async function migrateData() {
  console.log('🚀 Starting full database export to Firebase Cloud Firestore (Project: ' + projectId + ')...');

  try {
    // 1. Export users
    const users = await getSqliteRows('SELECT * FROM users');
    console.log(`Exporting ${users.length} users...`);
    for (const u of users) {
      await firestoreDb.collection('users').doc(u.id).set({
        name: u.name,
        phone: u.phone,
        created_at: u.created_at,
        settings_sms: u.settings_sms !== undefined ? u.settings_sms : 1,
        settings_wa: u.settings_wa !== undefined ? u.settings_wa : 1,
        settings_lang: u.settings_lang !== undefined ? u.settings_lang : 'english'
      }, { merge: true });
    }

    // 2. Export slots
    const slots = await getSqliteRows('SELECT * FROM slots');
    console.log(`Exporting ${slots.length} slots...`);
    for (const s of slots) {
      await firestoreDb.collection('slots').doc(s.id).set({
        date: s.date,
        start_time: s.start_time,
        end_time: s.end_time,
        status: s.status,
        price: s.price,
        held_until: s.held_until || null,
        held_by_user_id: s.held_by_user_id || null
      }, { merge: true });
    }

    // 3. Export bookings
    const bookings = await getSqliteRows('SELECT * FROM bookings');
    console.log(`Exporting ${bookings.length} bookings...`);
    for (const b of bookings) {
      const slotDoc = await firestoreDb.collection('slots').doc(b.slot_id).get();
      const userDoc = await firestoreDb.collection('users').doc(b.user_id).get();

      await firestoreDb.collection('bookings').doc(b.id).set({
        slot_id: b.slot_id,
        user_id: b.user_id,
        created_at: b.created_at,
        total_amount: b.total_amount,
        advance_amount: b.advance_amount,
        advance_paid_amount: b.advance_paid_amount || 0,
        balance_amount: b.balance_amount,
        razorpay_order_id: b.razorpay_order_id || null,
        razorpay_payment_id: b.razorpay_payment_id || null,
        payment_verified: b.payment_verified === 1 || b.payment_verified === true,
        booking_status: b.booking_status || 'confirmed',
        cancellation_deadline: b.cancellation_deadline || null,
        cancelled_at: b.cancelled_at || null,
        refund_amount: b.refund_amount || 0,
        refund_status: b.refund_status || null,
        balance_payment_status: b.balance_payment_status || 'pending',
        device_type: b.device_type || 'mobile',
        customer_name: userDoc.exists ? userDoc.data().name : '',
        customer_phone: userDoc.exists ? userDoc.data().phone : '',
        slot: slotDoc.exists ? slotDoc.data() : null
      }, { merge: true });
    }

    // 4. Export service passes
    try {
      const passes = await getSqliteRows('SELECT * FROM service_passes');
      console.log(`Exporting ${passes.length} service passes...`);
      for (const p of passes) {
        await firestoreDb.collection('service_passes').doc(p.id).set({
          type: p.type,
          category: p.category,
          title: p.title,
          customer_name: p.customer_name,
          customer_phone: p.customer_phone,
          valid_date: p.valid_date,
          price: p.price,
          price_details: p.price_details || '',
          status: p.status || 'confirmed',
          created_at: p.created_at
        }, { merge: true });
      }
    } catch (e) {
      console.log('No service_passes to export yet or table empty.');
    }

    // 5. Export event inquiries
    try {
      const inquiries = await getSqliteRows('SELECT * FROM event_inquiries');
      console.log(`Exporting ${inquiries.length} event inquiries...`);
      for (const eq of inquiries) {
        await firestoreDb.collection('event_inquiries').doc(eq.id).set({
          company: eq.company || '',
          name: eq.name,
          phone: eq.phone,
          date: eq.date || '',
          event_type: eq.event_type,
          status: eq.status || 'pending',
          created_at: eq.created_at
        }, { merge: true });
      }
    } catch (e) {
      console.log('No event_inquiries to export yet or table empty.');
    }

    // 6. Export admin settings
    const settings = await getSqliteRows('SELECT * FROM admin_settings LIMIT 1');
    if (settings.length > 0) {
      const st = settings[0];
      console.log('Exporting admin settings to Firestore...');
      await firestoreDb.collection('admin_settings').doc('settings').set({
        turf_name: st.turf_name || 'Cosmos Sports City',
        operating_hours_start: st.operating_hours_start || '06:00',
        operating_hours_end: st.operating_hours_end || '23:00',
        slot_duration_minutes: st.slot_duration_minutes || 60,
        price_per_slot: st.price_per_slot || 1200,
        price_per_slot_day: st.price_per_slot_day || 1200,
        price_per_slot_night: st.price_per_slot_night || 1500,
        advance_payment_percentage: st.advance_payment_percentage || 40,
        cancellation_window_hours: st.cancellation_window_hours || 4,
        sport_types_offered: st.sport_types_offered || 'Football, Badminton, Fitness Gym'
      }, { merge: true });
    }

    console.log('✅ DATABASE EXPORT TO FIREBASE CLOUD FIRESTORE COMPLETED SUCCESSFULLY!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  }
}

migrateData();
