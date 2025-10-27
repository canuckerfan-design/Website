# Talent Competition Management System

A lightweight, fast, and efficient web application for managing talent competitions, designed specifically for charity organizations with limited resources.

## Features

### Core Functionality

- **User Management**
  - Super admin account with full control
  - Role-based access (superadmin, admin, dataentry, verifier, viewer)
  - Secure authentication with JWT tokens

- **Event Management**
  - Create and manage event categories with custom criteria
  - Define 5 criteria per category with variable weightage
  - Schedule events with time and location tracking
  - Automatic conflict detection for parallel events

- **Participant Management**
  - Automatic generation of unique 3-digit participant IDs for blind judging
  - Organize participants by mission and region
  - Track participant registrations across multiple events
  - Prevent double-booking with intelligent scheduling

- **Judging & Scoring**
  - Support for 3 judges (Judge 0, 1, 2)
  - Customizable scoring criteria with weighted calculations
  - Criteria 1 and 2 carry higher weightage as specified
  - Automatic tie-breaking using criteria importance order

- **Results Publishing**
  - Three-stage workflow: Draft → Verified → Published
  - 30-minute blind results window (only participant IDs visible)
  - Appeals system during the blind window (£25 per appeal)
  - Automatic name revelation after appeal window closes

- **Championship Standings**
  - Real-time league tables by mission and region
  - Visual display of top 3 winners
  - Admin-controlled visibility toggle
  - Expandable full standings

- **Export Features**
  - PDF and Excel export of participant schedules
  - Excel export of event results
  - Participant ID-based schedule retrieval

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: PostgreSQL
- **Frontend**: Vanilla JavaScript (no heavy frameworks for minimal bloat)
- **Authentication**: JWT + bcryptjs
- **PDF Generation**: PDFKit
- **Excel Generation**: ExcelJS

## Installation

### Prerequisites

- Node.js (v14 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

### Step 1: Clone and Install Dependencies

```bash
cd Website
npm install
```

### Step 2: Configure Environment

Copy the example environment file and configure your database:

```bash
cp .env.example .env
```

Edit `.env` with your database credentials:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=talent_competition
DB_USER=postgres
DB_PASSWORD=your_password_here

PORT=3000
NODE_ENV=development

JWT_SECRET=your_very_secure_random_secret_key_change_this_in_production
JWT_EXPIRES_IN=24h

RESULTS_REVEAL_DELAY_MINUTES=30
APPEAL_COST=25
```

### Step 3: Initialize Database

```bash
npm run init-db
```

This will:
- Create the database if it doesn't exist
- Run all schema migrations
- Set up tables, indexes, and functions

### Step 4: Seed Initial Data

```bash
npm run seed
```

This will create:
- Super admin user (username: `admin`, password: `admin123`)
- Sample regions and missions
- Sample event categories
- Three judges (Judge 0, 1, 2)

**IMPORTANT**: Change the admin password immediately after first login!

### Step 5: Start the Server

```bash
npm start
```

For development with auto-reload:

```bash
npm run dev
```

The application will be available at `http://localhost:3000`

## Usage Guide

### Initial Setup

1. **Login** with the super admin account:
   - Username: `admin`
   - Password: `admin123`

2. **Create Users** (Users tab):
   - Add data entry users for score input
   - Add verifiers for results verification
   - Add viewers for read-only access

3. **Set Up Regions and Missions** (Participants tab):
   - Add all participating regions
   - Add missions for each region

### Event Setup

1. **Create Event Categories** (Events tab):
   - Define category name and description
   - Set up 5 criteria with:
     - Criteria names
     - Maximum points for each
     - Weightage percentage (must total 100%)
   - Ensure Criteria 1 and 2 have higher weightage

2. **Create Events**:
   - Select category
   - Set date, time, and location
   - Specify age group if applicable

### Participant Registration

1. **Add Participants** (Participants tab):
   - Enter full name, age, mission
   - System automatically generates unique 3-digit ID
   - Add contact information

2. **Register for Events**:
   - Select participant and event
   - System checks for scheduling conflicts
   - Prevents registration if parallel events overlap

### Scoring Process

1. **Enter Scores** (Scoring tab):
   - Select event
   - Enter scores for each participant from each judge
   - System validates against maximum points
   - Automatically calculates weighted totals

2. **Calculate Results**:
   - Click "Calculate Results" to aggregate judge scores
   - System averages scores and applies weightage
   - Automatic ranking with tie-breaking

3. **Verify Results** (Results tab):
   - Verifier reviews calculated results
   - Click "Verify Results" to approve

4. **Publish Results**:
   - Admin publishes verified results
   - Starts 30-minute appeal window
   - Only participant IDs visible initially

### Appeals Management

During the 30-minute window after publishing:

1. Participants can submit appeals through the system
2. Appeals require £25 payment
3. Admin reviews and approves/rejects appeals
4. After 30 minutes, participant names are revealed

### Championship Standings

- View real-time mission and region rankings
- Toggle visibility for public display
- Top 3 shown in visual podium format
- Full tables available on expand

### Export Reports

- Export participant schedules (PDF or Excel)
- Export event results (Excel)
- Search by participant number for quick access

## Database Schema

### Key Tables

- `users` - System users with role-based access
- `regions` - Geographic regions
- `missions` - Missions within regions
- `event_categories` - Event types with criteria
- `category_criteria` - Scoring criteria per category
- `events` - Specific event instances
- `participants` - Registered participants with unique IDs
- `event_registrations` - Participant-event relationships
- `judges` - The three judges
- `scores` - Raw scores from judges
- `event_results` - Calculated and published results
- `appeals` - Appeal submissions and resolutions
- `championship_settings` - System configuration

### Key Features

- **Automatic ID Generation**: PostgreSQL function generates unique 3-digit numbers
- **Result Calculation**: Stored procedure handles averaging and ranking
- **Tie Breaking**: Ranks by criteria importance (1→2→3→4→5)
- **Timestamps**: Automatic tracking of creation and updates

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/users` - Create user (superadmin only)
- `GET /api/auth/users` - List users
- `PUT /api/auth/users/:id` - Update user

### Events
- `GET /api/events/categories` - List categories
- `POST /api/events/categories` - Create category
- `GET /api/events` - List events
- `POST /api/events` - Create event
- `GET /api/events/:id` - Get event details
- `PUT /api/events/:id` - Update event
- `DELETE /api/events/:id` - Delete event

### Participants
- `GET /api/participants` - List participants
- `POST /api/participants` - Create participant
- `PUT /api/participants/:id` - Update participant
- `DELETE /api/participants/:id` - Delete participant
- `GET /api/participants/:id/schedule` - Get participant schedule
- `POST /api/participants/register` - Register for event
- `DELETE /api/participants/register/:eventId/:participantId` - Unregister

### Scoring
- `POST /api/scores` - Enter scores
- `GET /api/scores/event/:eventId` - Get event scores
- `POST /api/scores/calculate/:eventId` - Calculate results
- `GET /api/scores/results/:eventId` - Get event results
- `POST /api/scores/verify/:eventId` - Verify results
- `POST /api/scores/publish/:eventId` - Publish results
- `GET /api/scores/championship` - Get championship standings
- `POST /api/scores/championship/visibility` - Toggle visibility

### Appeals
- `POST /api/appeals` - Submit appeal
- `GET /api/appeals` - List appeals
- `PUT /api/appeals/:id` - Update appeal

### Exports
- `GET /api/exports/participant/:number/pdf` - Download participant schedule PDF
- `GET /api/exports/participant/:number/excel` - Download participant schedule Excel
- `GET /api/exports/event/:id/excel` - Download event results Excel

## Security Considerations

### Production Deployment

1. **Change Default Credentials**:
   ```sql
   UPDATE users SET password_hash = 'new_hashed_password' WHERE username = 'admin';
   ```

2. **Use Strong JWT Secret**:
   - Generate a random 256-bit key
   - Never commit `.env` file to version control

3. **Enable HTTPS**:
   - Use reverse proxy (nginx/Apache)
   - Obtain SSL certificate (Let's Encrypt)

4. **Database Security**:
   - Use strong database password
   - Restrict database access to application server only
   - Regular backups

5. **Environment Variables**:
   - Never expose `.env` file
   - Use environment-specific configurations

## Performance Optimization

### Database Indexes

All critical queries are indexed:
- Participant numbers
- Event dates
- Registration lookups
- Score calculations

### Lightweight Frontend

- No heavy frameworks (React, Vue, Angular)
- Vanilla JavaScript for fast load times
- Minimal CSS for small bundle size
- Compressed responses

### Caching Strategies

- JWT tokens reduce database lookups
- Static assets cached by browser
- Calculated results cached until recalculation

## Troubleshooting

### Database Connection Issues

```bash
# Check PostgreSQL is running
sudo service postgresql status

# Test connection
psql -U postgres -d talent_competition
```

### Port Already in Use

Change the PORT in `.env` file or kill the process:

```bash
lsof -ti:3000 | xargs kill
```

### Missing Dependencies

```bash
rm -rf node_modules
npm install
```

## Support

For issues or questions:
1. Check this README first
2. Review error logs in console
3. Verify database schema is up to date
4. Ensure all environment variables are set

## License

MIT License - Free for use by charitable organizations

## Credits

Built for community talent competitions with love and care for efficient, minimal resource usage.

---

**Version**: 1.0.0
**Last Updated**: 2025
