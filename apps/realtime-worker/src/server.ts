import http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { readState, uid, writeState } from '@shifa/db';

const PORT = Number(process.env.PORT || 4001);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';

async function runFollowupAndRedFlagCronSweep() {
  const todayIso = new Date().toISOString().slice(0, 10);
  let generatedCount = 0;

  await writeState((state) => {
    for (const ep of state.careEpisodes) {
      if (ep.status !== 'active' || !ep.nextFollowupDate) continue;
      if (ep.nextFollowupDate < todayIso) {
        const alreadyExists = state.alerts.some(
          (a) =>
            a.clinicId === ep.clinicId &&
            a.patientId === ep.patientId &&
            a.type === 'missed_followup' &&
            !a.isResolved,
        );
        if (!alreadyExists) {
          const patient = state.patients.find((p) => p.id === ep.patientId);
          if (patient) {
            state.alerts.unshift({
              id: uid('alt'),
              clinicId: ep.clinicId,
              patientId: patient.id,
              patientName: patient.fullName,
              patientPhone: patient.phone,
              type: 'missed_followup',
              severity: ep.riskLevel === 'critical' ? 'critical' : 'warning',
              title: `تأخر عن موعد المتابعة المحدد (${ep.nextFollowupDate})`,
              description: `الحلقة العلاجية النشطة: ${ep.title}`,
              isResolved: false,
              createdAt: new Date().toISOString(),
            });
            generatedCount++;
          }
        }
      }
    }
  });

  return generatedCount;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-worker-secret');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url === '/health') {
    const state = await readState();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        service: 'shifa-cloud-render-realtime-worker',
        clinicsCount: state.clinics.length,
        timestamp: new Date().toISOString(),
      }),
    );
    return;
  }

  if (req.url === '/broadcast' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body) as {
          clinicId?: string;
          clinicSlug?: string;
          event: string;
          payload: unknown;
        };
        if (parsed.clinicId) {
          io.to(`clinic:${parsed.clinicId}`).emit(parsed.event, parsed.payload);
        }
        if (parsed.clinicSlug) {
          io.to(`slug:${parsed.clinicSlug}`).emit(parsed.event, parsed.payload);
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ broadcasted: true }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'INVALID_JSON' }));
      }
    });
    return;
  }

  if (req.url === '/jobs/sweep-followups' && req.method === 'POST') {
    const created = await runFollowupAndRedFlagCronSweep();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, alertsCreated: created }));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'NOT_FOUND' }));
});

const io = new SocketIOServer(server, {
  cors: {
    origin: ALLOWED_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  socket.on('join_clinic', (clinicId: string) => {
    if (clinicId) socket.join(`clinic:${clinicId}`);
  });

  socket.on('join_public_queue', (clinicSlug: string) => {
    if (clinicSlug) socket.join(`slug:${clinicSlug}`);
  });

  socket.on('join_telemedicine', (roomCode: string) => {
    if (roomCode) {
      socket.join(`tele:${roomCode}`);
      socket.to(`tele:${roomCode}`).emit('peer_joined', { peerId: socket.id });
    }
  });

  socket.on('tele_chat_message', (data: { roomCode: string; sender: string; text: string }) => {
    if (data?.roomCode) {
      io.to(`tele:${data.roomCode}`).emit('tele_chat_message', {
        ...data,
        timestamp: new Date().toISOString(),
      });
    }
  });

  socket.on('queue_call_patient', (data: { clinicId: string; clinicSlug?: string; queueNumber: number; patientName: string; roomLabel?: string }) => {
    if (data?.clinicId) {
      io.to(`clinic:${data.clinicId}`).emit('queue_called', data);
    }
    if (data?.clinicSlug) {
      io.to(`slug:${data.clinicSlug}`).emit('queue_called', data);
    }
  });
});

// Scheduled cron sweep every 15 minutes for missed follow-up alarms
setInterval(() => {
  runFollowupAndRedFlagCronSweep().catch((err) =>
    console.error('[Cron Sweep Error]:', err),
  );
}, 15 * 60 * 1000);

server.listen(PORT, () => {
  console.log(`[ShifaCloud Render Worker] Realtime WebSockets & Cron running on port ${PORT}`);
});
