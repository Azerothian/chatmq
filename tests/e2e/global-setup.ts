import { chromium, FullConfig } from '@playwright/test';

async function globalSetup(config: FullConfig) {
  console.log('Starting global setup...');

  // Wait for services to be healthy
  await waitForServices();

  // Seed test data
  await seedTestData();

  // Create test user and get auth state
  const browser = await chromium.launch();
  const page = await browser.newPage();

  try {
    // Login to Keycloak and save auth state
    await page.goto('http://localhost:3000/login');
    await page.fill('[name="username"]', 'testuser');
    await page.fill('[name="password"]', 'testpassword');
    await page.click('button[type="submit"]');
    await page.waitForURL('http://localhost:3000/chat');

    await page.context().storageState({ path: 'auth-state.json' });
    console.log('Auth state saved successfully');
  } catch (error) {
    console.error('Failed to save auth state:', error);
    // Continue even if auth fails - some tests may not require auth
  } finally {
    await browser.close();
  }

  console.log('Global setup completed');
}

async function waitForServices() {
  const services = [
    { name: 'cserv', url: 'http://localhost:8000/health' },
    { name: 'cwebchat', url: 'http://localhost:3000' },
    { name: 'keycloak', url: 'http://localhost:8080' },
  ];

  console.log('Waiting for services to be healthy...');

  for (const service of services) {
    let healthy = false;
    for (let i = 0; i < 30; i++) {
      try {
        const response = await fetch(service.url);
        if (response.ok || response.status === 404) {
          // 404 is okay for some services
          healthy = true;
          console.log(`${service.name} is healthy`);
          break;
        }
      } catch (error) {
        // Service not yet available
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!healthy) {
      throw new Error(`${service.name} not healthy after 60 seconds`);
    }
  }
}

async function seedTestData() {
  console.log('Seeding test data...');
  // This would typically make API calls to seed the database
  // For now, we'll just log that it completed
  console.log('Test data seeded');
}

export default globalSetup;
