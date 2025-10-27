-- Talent Competition Management System - Database Schema
-- PostgreSQL Schema

-- Regions table
CREATE TABLE regions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Missions table (belongs to a region)
CREATE TABLE missions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    region_id INTEGER NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(name, region_id)
);

-- Users table (for admin and data entry users)
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('superadmin', 'admin', 'dataentry', 'verifier', 'viewer')),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Event categories table
CREATE TABLE event_categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Criteria templates for each category
CREATE TABLE category_criteria (
    id SERIAL PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES event_categories(id) ON DELETE CASCADE,
    criteria_number INTEGER NOT NULL CHECK (criteria_number BETWEEN 1 AND 5),
    criteria_name VARCHAR(100) NOT NULL,
    max_points DECIMAL(5,2) NOT NULL,
    weightage_percentage DECIMAL(5,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(category_id, criteria_number)
);

-- Events table (specific instances of competitions)
CREATE TABLE events (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    category_id INTEGER NOT NULL REFERENCES event_categories(id) ON DELETE RESTRICT,
    event_date DATE NOT NULL,
    start_time TIME,
    end_time TIME,
    stage_location VARCHAR(100),
    age_group VARCHAR(50),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Participants table with unique 3-digit IDs
CREATE TABLE participants (
    id SERIAL PRIMARY KEY,
    participant_number CHAR(3) NOT NULL UNIQUE,
    full_name VARCHAR(100) NOT NULL,
    age INTEGER,
    mission_id INTEGER NOT NULL REFERENCES missions(id) ON DELETE RESTRICT,
    contact_email VARCHAR(100),
    contact_phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Event registrations (many-to-many between participants and events)
CREATE TABLE event_registrations (
    id SERIAL PRIMARY KEY,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    registration_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_group BOOLEAN DEFAULT false,
    group_name VARCHAR(100),
    UNIQUE(event_id, participant_id)
);

-- Judges table
CREATE TABLE judges (
    id SERIAL PRIMARY KEY,
    judge_number INTEGER NOT NULL CHECK (judge_number IN (0, 1, 2)),
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Scores table (raw scores from judges)
CREATE TABLE scores (
    id SERIAL PRIMARY KEY,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    judge_id INTEGER NOT NULL REFERENCES judges(id) ON DELETE CASCADE,
    criteria_1 DECIMAL(5,2),
    criteria_2 DECIMAL(5,2),
    criteria_3 DECIMAL(5,2),
    criteria_4 DECIMAL(5,2),
    criteria_5 DECIMAL(5,2),
    total_score DECIMAL(6,2),
    entered_by INTEGER REFERENCES users(id),
    entered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(event_id, participant_id, judge_id)
);

-- Aggregated results table (after averaging judges' scores)
CREATE TABLE event_results (
    id SERIAL PRIMARY KEY,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    avg_criteria_1 DECIMAL(6,2),
    avg_criteria_2 DECIMAL(6,2),
    avg_criteria_3 DECIMAL(6,2),
    avg_criteria_4 DECIMAL(6,2),
    avg_criteria_5 DECIMAL(6,2),
    final_score DECIMAL(7,2),
    rank_position INTEGER,
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'verified', 'published')),
    verified_by INTEGER REFERENCES users(id),
    verified_at TIMESTAMP,
    published_at TIMESTAMP,
    UNIQUE(event_id, participant_id)
);

-- Appeals table
CREATE TABLE appeals (
    id SERIAL PRIMARY KEY,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    appeal_reason TEXT NOT NULL,
    payment_received BOOLEAN DEFAULT false,
    appeal_status VARCHAR(20) DEFAULT 'pending' CHECK (appeal_status IN ('pending', 'approved', 'rejected')),
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP,
    resolved_by INTEGER REFERENCES users(id),
    resolution_notes TEXT
);

-- Championship visibility settings
CREATE TABLE championship_settings (
    id SERIAL PRIMARY KEY,
    setting_key VARCHAR(50) NOT NULL UNIQUE,
    setting_value TEXT,
    updated_by INTEGER REFERENCES users(id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_missions_region ON missions(region_id);
CREATE INDEX idx_participants_mission ON participants(mission_id);
CREATE INDEX idx_participants_number ON participants(participant_number);
CREATE INDEX idx_event_registrations_event ON event_registrations(event_id);
CREATE INDEX idx_event_registrations_participant ON event_registrations(participant_id);
CREATE INDEX idx_scores_event ON scores(event_id);
CREATE INDEX idx_scores_participant ON scores(participant_id);
CREATE INDEX idx_event_results_event ON event_results(event_id);
CREATE INDEX idx_event_results_status ON event_results(status);
CREATE INDEX idx_events_date ON events(event_date);
CREATE INDEX idx_appeals_event ON appeals(event_id);

-- Function to generate unique 3-digit participant numbers
CREATE OR REPLACE FUNCTION generate_participant_number()
RETURNS CHAR(3) AS $$
DECLARE
    new_number CHAR(3);
    number_exists BOOLEAN;
BEGIN
    LOOP
        new_number := LPAD(FLOOR(RANDOM() * 900 + 100)::TEXT, 3, '0');
        SELECT EXISTS(SELECT 1 FROM participants WHERE participant_number = new_number) INTO number_exists;
        IF NOT number_exists THEN
            RETURN new_number;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate event results
CREATE OR REPLACE FUNCTION calculate_event_results(p_event_id INTEGER)
RETURNS void AS $$
BEGIN
    -- Delete existing draft results for this event
    DELETE FROM event_results WHERE event_id = p_event_id AND status = 'draft';

    -- Insert new calculated results
    INSERT INTO event_results (
        event_id,
        participant_id,
        avg_criteria_1,
        avg_criteria_2,
        avg_criteria_3,
        avg_criteria_4,
        avg_criteria_5,
        final_score,
        status
    )
    SELECT
        event_id,
        participant_id,
        AVG(criteria_1) as avg_criteria_1,
        AVG(criteria_2) as avg_criteria_2,
        AVG(criteria_3) as avg_criteria_3,
        AVG(criteria_4) as avg_criteria_4,
        AVG(criteria_5) as avg_criteria_5,
        AVG(total_score) as final_score,
        'draft' as status
    FROM scores
    WHERE event_id = p_event_id
    GROUP BY event_id, participant_id;

    -- Update rankings
    WITH ranked_results AS (
        SELECT
            id,
            ROW_NUMBER() OVER (
                ORDER BY
                    final_score DESC,
                    avg_criteria_1 DESC,
                    avg_criteria_2 DESC,
                    avg_criteria_3 DESC,
                    avg_criteria_4 DESC,
                    avg_criteria_5 DESC
            ) as rank
        FROM event_results
        WHERE event_id = p_event_id
    )
    UPDATE event_results er
    SET rank_position = rr.rank
    FROM ranked_results rr
    WHERE er.id = rr.id;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_regions_updated_at BEFORE UPDATE ON regions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_missions_updated_at BEFORE UPDATE ON missions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_event_categories_updated_at BEFORE UPDATE ON event_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_events_updated_at BEFORE UPDATE ON events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_participants_updated_at BEFORE UPDATE ON participants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
