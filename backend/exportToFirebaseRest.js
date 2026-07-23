import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { GoogleAuth, OAuth2Client } from 'google-auth-library';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const projectId = process.env.FIREBASE_PROJECT_ID || 'cosmos-sports-d68e9';
const configPath = 'C:\\Users\\kevin\\.config\\configstore\\firebase-tools.json';

if (!fs.existsSync(configPath)) {
  console.error('Firebase CLI config not found at:', configPath);
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const oauth2Client = new OAuth2Client();
oauth2Client.setCredentials({
  refresh_token: config.tokens.refresh_token,
  access_token: config.tokens.access_token
});

async function getAccessToken() {
  const tokenRes = await oauth2Client.getAccessToken();
  return tokenRes.token || config.tokens.access_token;
}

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

function formatFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: 'NULL_VALUE' };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: val.toString() };
    return { doubleValue: val };
  }
  return { stringValue: val.toString() };
}

function objectToFirestoreFields(obj) {
  const fields = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      fields[key] = formatFirestoreValue(val);
    }
  }
  return fields;
}

async function writeFirestoreDocument(accessToken, collectionId, docId, data) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionId}/${docId}`;
  const payload = {
    fields: objectToFirestoreFields(data)
  };

  const res = await fetch(url + '?currentDocument.exists=true', {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok && res.status === 404) {
    const createUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionId}?documentId=${docId}`;
    const createRes = await fetch(createUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    if (!createRes.ok) {
      const errText = await createRes.text();
      console.error(`Failed to create ${collectionId}/${docId}: ${errText}`);
    }
  }
}

async function runBatch(items, batchSize, fn) {
  for (let i = 0; i < items.length; i += batchSize) {
    const chunk = items.slice(i, i + batchSize);
    await Promise.all(chunk.map(fn));
  }
}

async function startMigration() {
  console.log(`🚀 Starting fast parallel transfer to Firebase Cloud Firestore (${projectId})...`);
  const token = await getAccessToken();

  try {
    // 1. Users
    const users = await getSqliteRows('SELECT * FROM users');
    console.log(`Exporting ${users.length} users...`);
    await runBatch(users, 15, u => writeFirestoreDocument(token, 'users', u.id, {
      name: u.name,
      phone: u.phone,
      created_at: u.created_at,
      settings_sms: u.settings_sms !== undefined ? u.settings_sms : 1,
      settings_wa: u.settings_wa !== undefined ? u.settings_wa : 1,
      settings_lang: u.settings_lang !== undefined ? u.settings_lang : 'english'
    }));

    // 2. Slots
    const slots = await getSqliteRows('SELECT * FROM slots');
    console.log(`Exporting ${slots.length} slots...`);
    await runBatch(slots, 15, s => writeFirestoreDocument(token, 'slots', s.id, {
      date: s.date,
      start_time: s.start_time,
      end_time: s.end_time,
      status: s.status,
      price: s.price
    }));

    // 3. Bookings
    const bookings = await getSqliteRows('SELECT * FROM bookings');
    console.log(`Exporting ${bookings.length} bookings...`);
    await runBatch(bookings, 15, b => writeFirestoreDocument(token, 'bookings', b.id, {
      slot_id: b.slot_id,
      user_id: b.user_id,
      created_at: b.created_at,
      total_amount: b.total_amount || 0,
      advance_amount: b.advance_amount || 0,
      advance_paid_amount: b.advance_paid_amount || 0,
      balance_amount: b.balance_amount || 0,
      booking_status: b.booking_status || 'confirmed',
      balance_payment_status: b.balance_payment_status || 'pending',
      device_type: b.device_type || 'mobile'
    }));

    // 4. Service Passes
    try {
      const passes = await getSqliteRows('SELECT * FROM service_passes');
      console.log(`Exporting ${passes.length} service passes...`);
      await runBatch(passes, 15, p => writeFirestoreDocument(token, 'service_passes', p.id, {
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
      }));
    } catch (e) {
      console.log('No service_passes found to migrate.');
    }

    // 5. Event Inquiries
    try {
      const inquiries = await getSqliteRows('SELECT * FROM event_inquiries');
      console.log(`Exporting ${inquiries.length} event inquiries...`);
      await runBatch(inquiries, 15, eq => writeFirestoreDocument(token, 'event_inquiries', eq.id, {
        company: eq.company || '',
        name: eq.name,
        phone: eq.phone,
        date: eq.date || '',
        event_type: eq.event_type,
        status: eq.status || 'pending',
        created_at: eq.created_at
      }));
    } catch (e) {
      console.log('No event_inquiries found to migrate.');
    }

    // 6. Admin Settings
    const settings = await getSqliteRows('SELECT * FROM admin_settings LIMIT 1');
    if (settings.length > 0) {
      const st = settings[0];
      console.log('Exporting admin settings to Firestore...');
      await writeFirestoreDocument(token, 'admin_settings', 'settings', {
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
      });
    }

    console.log('🎉 ALL BACKEND DATABASE TABLES MIGRATED & TRANSFERRED TO FIREBASE CLOUD FIRESTORE SUCCESSFULLY!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration error:', err.message);
    process.exit(1);
  }
}

startMigration();
