const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const db = require('../config/database');

const exportParticipantSchedulePDF = async (req, res) => {
    try {
        const { participantNumber } = req.params;

        const participantResult = await db.query(`
            SELECT p.*, m.name as mission_name, r.name as region_name
            FROM participants p
            JOIN missions m ON p.mission_id = m.id
            JOIN regions r ON m.region_id = r.id
            WHERE p.participant_number = $1
        `, [participantNumber]);

        if (participantResult.rows.length === 0) {
            return res.status(404).json({ error: 'Participant not found' });
        }

        const participant = participantResult.rows[0];

        const eventsResult = await db.query(`
            SELECT e.*, ec.name as category_name, er.group_name
            FROM event_registrations er
            JOIN events e ON er.event_id = e.id
            JOIN event_categories ec ON e.category_id = ec.id
            WHERE er.participant_id = $1
            ORDER BY e.event_date, e.start_time
        `, [participant.id]);

        const doc = new PDFDocument({ margin: 50 });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=participant-${participantNumber}-schedule.pdf`);

        doc.pipe(res);

        // Title
        doc.fontSize(20).text('Participant Schedule', { align: 'center' });
        doc.moveDown();

        // Participant details
        doc.fontSize(14).text(`Participant #: ${participant.participant_number}`, { continued: false });
        doc.fontSize(12).text(`Name: ${participant.full_name}`);
        doc.text(`Mission: ${participant.mission_name}`);
        doc.text(`Region: ${participant.region_name}`);
        if (participant.age) {
            doc.text(`Age: ${participant.age}`);
        }
        doc.moveDown();

        // Events table
        doc.fontSize(14).text('Registered Events:', { underline: true });
        doc.moveDown(0.5);

        if (eventsResult.rows.length === 0) {
            doc.fontSize(10).text('No events registered yet.');
        } else {
            eventsResult.rows.forEach((event, index) => {
                doc.fontSize(11).text(`${index + 1}. ${event.name}`, { bold: true });
                doc.fontSize(9);
                doc.text(`   Category: ${event.category_name}`);
                doc.text(`   Date: ${new Date(event.event_date).toLocaleDateString()}`);
                if (event.start_time) {
                    doc.text(`   Time: ${event.start_time}${event.end_time ? ' - ' + event.end_time : ''}`);
                }
                if (event.stage_location) {
                    doc.text(`   Location: ${event.stage_location}`);
                }
                if (event.age_group) {
                    doc.text(`   Age Group: ${event.age_group}`);
                }
                if (event.group_name) {
                    doc.text(`   Group Name: ${event.group_name}`);
                }
                doc.moveDown(0.5);
            });
        }

        doc.moveDown();
        doc.fontSize(8).text(`Generated on: ${new Date().toLocaleString()}`, { align: 'right' });

        doc.end();
    } catch (error) {
        console.error('Export participant schedule PDF error:', error);
        res.status(500).json({ error: 'Failed to export schedule' });
    }
};

const exportParticipantScheduleExcel = async (req, res) => {
    try {
        const { participantNumber } = req.params;

        const participantResult = await db.query(`
            SELECT p.*, m.name as mission_name, r.name as region_name
            FROM participants p
            JOIN missions m ON p.mission_id = m.id
            JOIN regions r ON m.region_id = r.id
            WHERE p.participant_number = $1
        `, [participantNumber]);

        if (participantResult.rows.length === 0) {
            return res.status(404).json({ error: 'Participant not found' });
        }

        const participant = participantResult.rows[0];

        const eventsResult = await db.query(`
            SELECT e.*, ec.name as category_name, er.group_name
            FROM event_registrations er
            JOIN events e ON er.event_id = e.id
            JOIN event_categories ec ON e.category_id = ec.id
            WHERE er.participant_id = $1
            ORDER BY e.event_date, e.start_time
        `, [participant.id]);

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Schedule');

        // Participant info
        worksheet.addRow(['Participant Schedule']);
        worksheet.addRow([]);
        worksheet.addRow(['Participant #:', participant.participant_number]);
        worksheet.addRow(['Name:', participant.full_name]);
        worksheet.addRow(['Mission:', participant.mission_name]);
        worksheet.addRow(['Region:', participant.region_name]);
        if (participant.age) {
            worksheet.addRow(['Age:', participant.age]);
        }
        worksheet.addRow([]);

        // Events table
        worksheet.addRow(['Registered Events']);
        worksheet.addRow(['Event Name', 'Category', 'Date', 'Start Time', 'End Time', 'Location', 'Age Group', 'Group Name']);

        eventsResult.rows.forEach(event => {
            worksheet.addRow([
                event.name,
                event.category_name,
                new Date(event.event_date).toLocaleDateString(),
                event.start_time || '',
                event.end_time || '',
                event.stage_location || '',
                event.age_group || '',
                event.group_name || ''
            ]);
        });

        // Styling
        worksheet.getRow(1).font = { bold: true, size: 16 };
        worksheet.getRow(9).font = { bold: true };
        worksheet.getRow(10).font = { bold: true };
        worksheet.getRow(10).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFD3D3D3' }
        };

        // Auto-fit columns
        worksheet.columns.forEach(column => {
            let maxLength = 0;
            column.eachCell({ includeEmpty: true }, cell => {
                const length = cell.value ? cell.value.toString().length : 10;
                if (length > maxLength) {
                    maxLength = length;
                }
            });
            column.width = Math.min(maxLength + 2, 50);
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=participant-${participantNumber}-schedule.xlsx`);

        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        console.error('Export participant schedule Excel error:', error);
        res.status(500).json({ error: 'Failed to export schedule' });
    }
};

const exportEventResultsExcel = async (req, res) => {
    try {
        const { eventId } = req.params;

        const eventResult = await db.query(`
            SELECT e.*, ec.name as category_name
            FROM events e
            JOIN event_categories ec ON e.category_id = ec.id
            WHERE e.id = $1
        `, [eventId]);

        if (eventResult.rows.length === 0) {
            return res.status(404).json({ error: 'Event not found' });
        }

        const event = eventResult.rows[0];

        const resultsResult = await db.query(`
            SELECT er.*,
                p.participant_number,
                p.full_name as participant_name,
                m.name as mission_name,
                r.name as region_name
            FROM event_results er
            JOIN participants p ON er.participant_id = p.id
            JOIN missions m ON p.mission_id = m.id
            JOIN regions r ON m.region_id = r.id
            WHERE er.event_id = $1
            ORDER BY er.rank_position
        `, [eventId]);

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Results');

        // Event info
        worksheet.addRow(['Event Results']);
        worksheet.addRow([]);
        worksheet.addRow(['Event:', event.name]);
        worksheet.addRow(['Category:', event.category_name]);
        worksheet.addRow(['Date:', new Date(event.event_date).toLocaleDateString()]);
        worksheet.addRow([]);

        // Results table
        worksheet.addRow(['Results']);
        worksheet.addRow(['Rank', 'Participant #', 'Name', 'Mission', 'Region', 'Criteria 1', 'Criteria 2', 'Criteria 3', 'Criteria 4', 'Criteria 5', 'Final Score', 'Status']);

        resultsResult.rows.forEach(result => {
            worksheet.addRow([
                result.rank_position,
                result.participant_number,
                result.participant_name,
                result.mission_name,
                result.region_name,
                result.avg_criteria_1,
                result.avg_criteria_2,
                result.avg_criteria_3,
                result.avg_criteria_4,
                result.avg_criteria_5,
                result.final_score,
                result.status
            ]);
        });

        // Styling
        worksheet.getRow(1).font = { bold: true, size: 16 };
        worksheet.getRow(7).font = { bold: true };
        worksheet.getRow(8).font = { bold: true };
        worksheet.getRow(8).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFD3D3D3' }
        };

        // Highlight top 3
        for (let i = 0; i < Math.min(3, resultsResult.rows.length); i++) {
            const row = worksheet.getRow(9 + i);
            row.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: i === 0 ? 'FFFFD700' : i === 1 ? 'FFC0C0C0' : 'FFCD7F32' }
            };
        }

        worksheet.columns.forEach(column => {
            let maxLength = 0;
            column.eachCell({ includeEmpty: true }, cell => {
                const length = cell.value ? cell.value.toString().length : 10;
                if (length > maxLength) {
                    maxLength = length;
                }
            });
            column.width = Math.min(maxLength + 2, 50);
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=event-${eventId}-results.xlsx`);

        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        console.error('Export event results Excel error:', error);
        res.status(500).json({ error: 'Failed to export results' });
    }
};

module.exports = {
    exportParticipantSchedulePDF,
    exportParticipantScheduleExcel,
    exportEventResultsExcel
};
