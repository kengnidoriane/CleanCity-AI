/**
 * Demo seed — CleanCity AI (JavaScript — no TS compilation needed)
 * Usage : node prisma/seed.js
 */

require('dotenv').config()
const { PrismaClient } = require('../src/generated/prisma')
const argon2 = require('argon2')

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding demo data for Dakar...')

  // ── 1. Ville ──────────────────────────────────────────────────────────────
  const dakar = await prisma.city.upsert({
    where: { id: 'city-dakar-demo' },
    update: {},
    create: {
      id: 'city-dakar-demo',
      name: 'Dakar',
      country: 'Sénégal',
    },
  })
  console.log(`✔ City: ${dakar.name}`)

  // ── 2. Utilisateur municipal ──────────────────────────────────────────────
  const municipalHash = await argon2.hash('demo1234', { type: argon2.argon2id })
  const municipal = await prisma.user.upsert({
    where: { email: 'mairie@dakar.sn' },
    update: {},
    create: {
      name: 'Mairie de Dakar',
      email: 'mairie@dakar.sn',
      passwordHash: municipalHash,
      role: 'MUNICIPAL',
      cityId: dakar.id,
    },
  })
  console.log(`✔ Municipal user: ${municipal.email}`)

  // ── 3. Entreprise de collecte ─────────────────────────────────────────────
  const company = await prisma.company.upsert({
    where: { email: 'contact@proprete-dakar.sn' },
    update: {},
    create: {
      name: 'Propreté Dakar SARL',
      email: 'contact@proprete-dakar.sn',
      phone: '+221771234567',
      cityId: dakar.id,
    },
  })
  console.log(`✔ Company: ${company.name}`)

  const companyHash = await argon2.hash('demo1234', { type: argon2.argon2id })
  await prisma.user.upsert({
    where: { email: 'manager@proprete-dakar.sn' },
    update: {},
    create: {
      name: 'Moussa Diallo',
      email: 'manager@proprete-dakar.sn',
      passwordHash: companyHash,
      role: 'COMPANY',
      cityId: dakar.id,
    },
  })

  // ── 4. Chauffeur + camion ─────────────────────────────────────────────────
  const driverHash = await argon2.hash('demo1234', { type: argon2.argon2id })
  const driverUser = await prisma.user.upsert({
    where: { phone: '+221771111111' },
    update: {},
    create: {
      name: 'Ibrahima Sow',
      phone: '+221771111111',
      passwordHash: driverHash,
      role: 'CITIZEN',
      cityId: dakar.id,
    },
  })

  const driver = await prisma.driver.upsert({
    where: { userId: driverUser.id },
    update: {},
    create: {
      userId: driverUser.id,
      companyId: company.id,
    },
  })

  await prisma.truck.upsert({
    where: { id: 'truck-01-demo' },
    update: {},
    create: {
      id: 'truck-01-demo',
      name: 'Camion DK-01',
      companyId: company.id,
      driverId: driver.id,
      currentLat: 14.6937,
      currentLng: -17.4441,
      isActive: false,
    },
  })
  console.log(`✔ Truck + Driver created`)

  // ── 5. Citoyens ───────────────────────────────────────────────────────────
  const citizenHash = await argon2.hash('demo1234', { type: argon2.argon2id })
  const citizens = await Promise.all([
    prisma.user.upsert({
      where: { phone: '+221772000001' },
      update: {},
      create: { name: 'Fatou Ndiaye', phone: '+221772000001', passwordHash: citizenHash, role: 'CITIZEN', cityId: dakar.id },
    }),
    prisma.user.upsert({
      where: { phone: '+221772000002' },
      update: {},
      create: { name: 'Oumar Ba', phone: '+221772000002', passwordHash: citizenHash, role: 'CITIZEN', cityId: dakar.id },
    }),
    prisma.user.upsert({
      where: { phone: '+221772000003' },
      update: {},
      create: { name: 'Aminata Diop', phone: '+221772000003', passwordHash: citizenHash, role: 'CITIZEN', cityId: dakar.id },
    }),
  ])
  console.log(`✔ ${citizens.length} citizens created`)

  // ── 6. Signalements — vrais quartiers de Dakar ────────────────────────────
  const reportsData = [
    { lat: 14.6892, lng: -17.4478, type: 'PLASTIC',    severity: 'HIGH',   citizen: 0 },
    { lat: 14.6885, lng: -17.4465, type: 'ORGANIC',    severity: 'HIGH',   citizen: 1 },
    { lat: 14.6973, lng: -17.4396, type: 'BULKY',      severity: 'MEDIUM', citizen: 2 },
    { lat: 14.7124, lng: -17.4512, type: 'ELECTRONIC', severity: 'HIGH',   citizen: 0 },
    { lat: 14.7089, lng: -17.4489, type: 'ORGANIC',    severity: 'MEDIUM', citizen: 1 },
    { lat: 14.7090, lng: -17.4491, type: 'PLASTIC',    severity: 'LOW',    citizen: 2 }, // à 80m du précédent → clustérisé
    { lat: 14.7312, lng: -17.4598, type: 'HAZARDOUS',  severity: 'HIGH',   citizen: 0 },
    { lat: 14.7298, lng: -17.4601, type: 'BULKY',      severity: 'LOW',    citizen: 1 }, // à 160m → clustérisé
  ]

  for (const r of reportsData) {
    await prisma.wasteReport.create({
      data: {
        userId: citizens[r.citizen].id,
        cityId: dakar.id,
        latitude: r.lat,
        longitude: r.lng,
        wasteType: r.type,
        severity: r.severity,
        status: 'PENDING',
        photoUrl: 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?w=400',
      },
    })
  }
  console.log(`✔ ${reportsData.length} waste reports created`)

  // ── 7. Schedules ──────────────────────────────────────────────────────────
  const schedules = [
    { zone: 'Medina',              day: 1, start: '07:00', end: '10:00' },
    { zone: 'Plateau',             day: 2, start: '07:00', end: '10:00' },
    { zone: 'Grand-Dakar',         day: 3, start: '08:00', end: '11:00' },
    { zone: 'HLM',                 day: 4, start: '08:00', end: '11:00' },
    { zone: 'Parcelles Assainies', day: 5, start: '07:00', end: '12:00' },
  ]

  for (const s of schedules) {
    await prisma.schedule.create({
      data: {
        companyId: company.id,
        cityId: dakar.id,
        zone: s.zone,
        dayOfWeek: s.day,
        timeWindowStart: s.start,
        timeWindowEnd: s.end,
      },
    })
  }
  console.log(`✔ ${schedules.length} collection schedules created`)

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('🔑 DEMO CREDENTIALS (password: demo1234)')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('Municipal  → mairie@dakar.sn')
  console.log('Company    → manager@proprete-dakar.sn')
  console.log('Citizen    → +221772000001 (Fatou Ndiaye)')
  console.log('City ID    → city-dakar-demo')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
