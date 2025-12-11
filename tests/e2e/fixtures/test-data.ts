export const testUsers = {
  admin: {
    username: 'admin',
    email: 'admin@chatmq.test',
    password: 'admin123',
  },
  user1: {
    username: 'testuser',
    email: 'testuser@chatmq.test',
    password: 'testpassword',
  },
  user2: {
    username: 'testuser2',
    email: 'testuser2@chatmq.test',
    password: 'testpassword2',
  },
};

export const testConversations = [
  {
    name: 'Test Conversation 1',
    participants: ['testuser', 'testuser2'],
  },
  {
    name: 'Test Conversation 2',
    participants: ['testuser'],
  },
];

export const testMessages = [
  {
    content: 'Hello, this is a test message',
    sender: 'testuser',
  },
  {
    content: 'This is a reply',
    sender: 'testuser2',
  },
];

// ============================================================================
// Knowledge Base Test Data
// ============================================================================

export const testKBDocuments = [
  {
    title: 'AI Fundamentals',
    sourceType: 'text' as const,
    content: `
      Artificial Intelligence (AI) is the simulation of human intelligence in machines.
      Machine learning is a subset of AI that enables systems to learn from data.
      Deep learning uses neural networks with multiple layers to process complex patterns.
      Natural Language Processing (NLP) allows machines to understand human language.
    `,
  },
  {
    title: 'Web Development Guide',
    sourceType: 'text' as const,
    content: `
      Modern web development involves HTML, CSS, and JavaScript.
      React and Vue are popular frontend frameworks for building user interfaces.
      Node.js enables server-side JavaScript development.
      TypeScript adds static typing to JavaScript for better developer experience.
    `,
  },
  {
    title: 'Database Best Practices',
    sourceType: 'text' as const,
    content: `
      Databases store and organize data for applications.
      SQL databases like PostgreSQL provide relational data storage.
      NoSQL databases like MongoDB offer flexible document storage.
      Proper indexing is crucial for query performance.
    `,
  },
];

export const testKBSearchQueries = [
  {
    query: 'machine learning',
    expectedDocumentTitle: 'AI Fundamentals',
  },
  {
    query: 'React JavaScript',
    expectedDocumentTitle: 'Web Development Guide',
  },
  {
    query: 'MongoDB indexing',
    expectedDocumentTitle: 'Database Best Practices',
  },
];

export const testKBUrls = [
  {
    title: 'Example Documentation',
    url: 'https://example.com/docs.txt',
  },
];

export const testKBFiles = [
  {
    name: 'sample-document.txt',
    mimeType: 'text/plain',
    content: 'This is a sample text file for testing file uploads.',
  },
  {
    name: 'sample-markdown.md',
    mimeType: 'text/markdown',
    content: `
# Sample Markdown

This is a **markdown** document.

## Features
- Lists
- Headers
- Formatting
    `,
  },
];
