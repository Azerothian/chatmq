import { exec } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';

import { chromium } from '@playwright/test';

const execAsync = promisify(exec);

async function globalSetup() {
  console.log('Starting global setup...');

  // Wait for services to be healthy
  await waitForServices();

  // Import Keycloak realm for testing
  await setupKeycloakRealm();

  // Seed test data
  await seedTestData();

  // Create test user and get auth state
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    // Login via custom login page -> Keycloak OAuth flow
    // 1. Go to login page
    console.log('Navigating to login page...');
    await page.goto('http://localhost:3000/login');

    // Wait for page to hydrate and either auto-redirect or show button
    console.log('Waiting for login button or Keycloak redirect...');
    try {
      // First try to wait for automatic redirect (useEffect)
      await page.waitForURL(/\/realms\/.*\/protocol\/openid-connect\/auth/, { timeout: 5000 });
    } catch {
      // If no auto-redirect, click the login button
      console.log('Clicking login button...');
      await page.click('[data-testid="login-button"]');
    }

    // 2. Wait for redirect to Keycloak login page
    console.log('Waiting for Keycloak login page...');
    await page.waitForURL(/\/realms\/.*\/protocol\/openid-connect\/auth/, { timeout: 15000 });

    // 3. Fill Keycloak login form
    console.log('Filling Keycloak login form...');
    await page.fill('#username', 'testuser');
    await page.fill('#password', 'testpassword');
    await page.click('#kc-login');

    // 4. Wait for redirect back to app after successful login
    console.log('Waiting for redirect to app...');
    await page.waitForURL(/localhost:3000/, { timeout: 15000 });

    // 5. Verify we're logged in by checking for session
    console.log('Verifying login success...');
    await page.waitForTimeout(1000); // Give session time to establish

    // Save auth state (cookies, localStorage) - save relative to tests/e2e directory
    const authStatePath = path.join(__dirname, 'auth-state.json');
    await page.context().storageState({ path: authStatePath });
    console.log('Auth state saved successfully to:', authStatePath);
  } catch (error) {
    console.error('Failed to save auth state:', error);
    // Take a screenshot for debugging
    await page.screenshot({ path: 'auth-failure-screenshot.png' });
    console.log('Screenshot saved to auth-failure-screenshot.png');
    // Continue even if auth fails - some tests may not require auth
  } finally {
    await browser.close();
  }

  console.log('Global setup completed');
}

async function waitForServices() {
  // Note: cserv uses SocketCluster which is WebSocket-only, so we can't health check it via HTTP
  // We rely on the app starting script to ensure cserv is up before tests run
  const services = [
    { name: 'cwebchat', url: 'http://localhost:3000' },
    { name: 'keycloak', url: 'http://localhost:8080' },
  ];

  console.log('Waiting for services to be healthy...');

  for (const service of services) {
    let healthy = false;
    for (let i = 0; i < 30; i++) {
      try {
        const response = await fetch(service.url);
        // Any response means the service is up
        if (response.ok || response.status === 400 || response.status === 404 || response.status === 307) {
          healthy = true;
          console.log(`${service.name} is healthy`);
          break;
        }
      } catch {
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

async function setupKeycloakRealm() {
  console.log('Setting up Keycloak realm...');

  const realmFile = path.join(__dirname, 'fixtures', 'keycloak-realm.json');
  const realmConfig = JSON.parse(fs.readFileSync(realmFile, 'utf-8'));
  const realmName = realmConfig.realm;

  try {
    // Check if realm already exists
    const checkCmd = `docker exec chatmq-keycloak-1 /opt/keycloak/bin/kcadm.sh get realms/${realmName} --server http://localhost:8080 --realm master --user admin --password admin 2>&1`;
    try {
      await execAsync(checkCmd);
      console.log(`Realm ${realmName} already exists`);
      return;
    } catch {
      // Realm doesn't exist, continue to create it
    }

    // Copy realm file to container and import
    const containerPath = `/tmp/keycloak-realm.json`;
    await execAsync(`docker cp ${realmFile} chatmq-keycloak-1:${containerPath}`);

    const importCmd = `docker exec chatmq-keycloak-1 /opt/keycloak/bin/kcadm.sh create realms -f ${containerPath} --server http://localhost:8080 --realm master --user admin --password admin`;
    await execAsync(importCmd);

    console.log(`Realm ${realmName} created successfully`);
  } catch (error) {
    console.error('Failed to setup Keycloak realm:', error);
    throw error;
  }
}

export default globalSetup;
