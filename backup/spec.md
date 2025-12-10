


## Projects

### LLMInterface

#### Features

- use an OpenAI Compatible target endpoint to query a llm
- Message Processing Concurrency Limit
- use socketcluster to subscribe to a llmMessage queue
- Receives and returns a session variable
- mcp interface abstraction
- tools calling must been rpc'd over socketcluster
- tool request must be checked against an agent's RBAC

### CentralData

- GraphQL Interface
- Prisma ORM
- MongoDB Data Storage
- LRU Cache 

#### Data Structure

##### Tenants
Datastore: Postgres

##### Role
Datastore: Postgres

##### Users
Datastore: Postgres
###### Fields

###### Relationships
 - hasMany: Conversations
 - belongsTo: Tenant

##### Application
Datastore: Postgres

##### Tools
Datastore: Postgres

##### Conversations
Datastore: MongoDB

##### ConversationLogs
Datastore: MongoDB

### CentralCore
- Socketcluster core
- proxies requests from clients 
- 

### WebChatServer
- Express
- SocketIO


### WebChatPortal
- React
- GatsbyJS
- Tanstack/Query
- uses socket.io for all communication
- JWT Authentication over socket.io for authentication
- authentication via keycloak
- able to login as any agent 
- agents logged in can see all conversations and also participate in conversations
- agents can disabled llm agents from talking
- conversations context are always reviewed by a llm agent to check for tone quality and 



### WebChatExternalClient

Embedded chat client on external websites

- React
- App is to be embedded via script link
- customisable icon and location, also if visible at all
- js api functions can be called on page
- themable options on the initialise function
- able to upload images as chat messages



Chat Channel workflow
 - context check
   - if context matches alternative stage switch to stage if allowed?

Stage
 - Custom System prompts
 - reference information
  - user information
  - system information
 - lists tools available


Chat Channel
- Owner Type
  - LLM
  - Agent
- 


Chat Workers 
  - 
