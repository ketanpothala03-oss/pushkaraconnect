import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import {
  adviseIncidentActionWithAi,
  AI_MODEL_ID,
  askPilgrimAssistant,
  buildLocalTriageFallback,
  explainIncidentStatusWithAi,
  sanitizeAiInput,
  summarizeFeedbackWithAi,
  summarizeOperationsWithAi,
  triageIncidentWithAi,
} from '../services/aiAssistService.js'

test('AI service configures meta/muse-ember-1.1:free and Edge Function keeps OPENROUTER_API_KEY server-side', () => {
  assert.equal(AI_MODEL_ID, 'meta/muse-ember-1.1:free')

  const configToml = readFileSync(resolve(process.cwd(), 'supabase/config.toml'), 'utf8')
  assert.match(configToml, /\[functions\.ai-assist\]/)
  assert.match(configToml, /verify_jwt\s*=\s*false/)

  const edgeFn = readFileSync(
    resolve(process.cwd(), 'supabase/functions/ai-assist/index.ts'),
    'utf8',
  )
  assert.match(edgeFn, /meta\/muse-ember-1\.1:free/)
  assert.match(edgeFn, /OPENROUTER_API_KEY/)

  const clientService = readFileSync(
    resolve(process.cwd(), 'src/services/aiAssistService.js'),
    'utf8',
  )
  assert.equal(clientService.includes('VITE_OPENROUTER'), false)
  assert.equal(clientService.includes('sk-or-'), false)
})

test('triageIncidentWithAi accurately classifies English, Telugu, and Hindi descriptions', async () => {
  const waterRes = await triageIncidentWithAi({
    description: 'No drinking water coming from tap near Gate 2',
    language: 'en',
  })
  assert.equal(waterRes.triage.categoryId, 'drinking-water-shortage')
  assert.equal(waterRes.model, 'meta/muse-ember-1.1:free')

  const teMedical = await triageIncidentWithAi({
    description: 'ఎవరైనా మూర్ఛతో ఉన్నారు వెంటనే డాక్టర్ కావాలి',
    language: 'te',
  })
  assert.equal(teMedical.triage.categoryId, 'medical-emergency')
  assert.equal(teMedical.triage.priority, 'CRITICAL')

  const hiToilet = buildLocalTriageFallback({
    description: 'घाट के पास शौचालय बहुत गंदा है सफाई चाहिए',
    language: 'hi',
  })
  assert.equal(hiToilet.triage.categoryId, 'toilet-cleaning')
})

test('askPilgrimAssistant & summarizeOperationsWithAi return localized guidance cleanly', async () => {
  const enReply = await askPilgrimAssistant({
    question: 'Someone needs urgent medical ambulance',
    language: 'en',
    ghatContext: { ghatCode: 'GH-001', ghatName: 'Rajahmundry Pushkar Ghat' },
  })
  assert.match(enReply.reply, /112/)
  assert.equal(enReply.model, 'meta/muse-ember-1.1:free')

  const teTrack = await askPilgrimAssistant({
    question: 'నా ఫిర్యాదు స్థితి ఎలా చూడాలి?',
    language: 'te',
  })
  assert.match(teTrack.reply, /స్థితి/)

  const brief = await summarizeOperationsWithAi({
    stats: { total: 12, open: 5, critical: 1 },
    hotspots: [
      {
        ghatCode: 'GH-001',
        ghatName: 'Rajahmundry Pushkar Ghat',
        riskScore: 92,
        recommendationText: 'Deploy extra sanitation team.',
      },
    ],
    language: 'en',
  })
  assert.match(brief.reply, /5 open out of 12/)
  assert.match(brief.reply, /GH-001/)
})

test('sanitizeAiInput strips HTML angle brackets and trims length', () => {
  const clean = sanitizeAiInput('  <script>alert(1)</script>Water tap broken  ', 25)
  assert.equal(clean.includes('<'), false)
  assert.equal(clean.includes('>'), false)
  assert.ok(clean.length <= 25)
})

test('explainIncidentStatusWithAi, adviseIncidentActionWithAi, and summarizeFeedbackWithAi work cleanly', async () => {
  const explained = await explainIncidentStatusWithAi({
    incident: { incidentCode: 'PK-2027-1001', status: 'WORK_IN_PROGRESS', ghatName: 'Pushkar Ghat' },
    statusLabel: 'Work in Progress',
    categoryTitle: 'No Drinking Water',
    language: 'te',
  })
  assert.match(explained.reply, /PK-2027-1001/)

  const supAdvice = await adviseIncidentActionWithAi({
    incident: {
      incidentCode: 'PK-2027-1001',
      category: 'toilet-cleaning',
      facilityName: 'Toilet Block 01',
      afterPhotoUrl: 'data:image/png;base64,AAA',
    },
    stage: 'SUPERVISOR',
    language: 'en',
  })
  assert.match(supAdvice.reply, /attached/i)

  const fbDigest = await summarizeFeedbackWithAi({
    entries: [{ type: 'EXPERIENCE', rating: 5, subject: 'Great Telugu Voice', message: 'Easy to use' }],
    language: 'en',
  })
  assert.match(fbDigest.reply, /1 entries analyzed/)
})
