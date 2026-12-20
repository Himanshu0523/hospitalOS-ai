// Uses OAuth2 refresh token to obtain access tokens. Requires:
//   credentials: { clientId, clientSecret, refreshToken }
//   config:      { calendarId }  (e.g. 'primary' or a shared calendar)

const axios = require('axios');
const { Connector } = require('../connector.interface');
const connectionService = require('../connection.service');
const auditService = require('../../audit/audit.service');
const logger = require('../../../config/logger');

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API_BASE = 'https://www.googleapis.com/calendar/v3';

class GoogleCalendarConnector extends Connector {
  async _accessToken() {
    const { clientId, clientSecret, refreshToken } = this.credentials;
    if (!clientId || !clientSecret || !refreshToken) throw new Error('Google Calendar: missing OAuth credentials');
    const resp = await axios.post(
      TOKEN_URL,
      new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 8000 }
    );
    return resp.data.access_token;
  }

  async healthCheck() {
    try {
      const token = await this._accessToken();
      const calendarId = this.config.calendarId || 'primary';
      const resp = await axios.get(
        `${API_BASE}/calendars/${encodeURIComponent(calendarId)}`,
        { headers: { Authorization: `Bearer ${token}` }, timeout: 8000 }
      );
      return { ok: true, calendarSummary: resp.data.summary };
    } catch (e) {
      return { ok: false, reason: e.response?.data?.error?.message || e.message };
    }
  }

  /**
   * Create a calendar event.
   * @param {object} event
   *   summary:       title
   *   description:   body
   *   start:         ISO date/time
   *   end:           ISO date/time
   *   timezone:      e.g. 'Asia/Kolkata'
   *   attendees:     [{ email }]
   *   location:      string
   */
  async send({ event, actorId = null }) {
    const token = await this._accessToken();
    const calendarId = this.config.calendarId || 'primary';

    const body = {
      summary: event.summary,
      description: event.description,
      location: event.location,
      start: { dateTime: new Date(event.start).toISOString(), timeZone: event.timezone || this.config.timezone || 'Asia/Kolkata' },
      end:   { dateTime: new Date(event.end).toISOString(),   timeZone: event.timezone || this.config.timezone || 'Asia/Kolkata' },
      attendees: event.attendees || [],
    };

    try {
      const resp = await axios.post(
        `${API_BASE}/calendars/${encodeURIComponent(calendarId)}/events`,
        body,
        { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, timeout: 15000 }
      );
      await connectionService.markUsed(this.connection._id);
      auditService.record({
        hospitalId: this.hospitalId, actorId,
        action: 'integration.gcal.create_event',
        resourceType: 'GoogleCalendarEvent', resourceId: null,
        status: 'success',
        metadata: { eventId: resp.data.id, summary: event.summary, calendarId },
      }).catch(() => {});
      return { ok: true, eventId: resp.data.id, htmlLink: resp.data.htmlLink };
    } catch (e) {
      const err = e.response?.data?.error?.message || e.message;
      await connectionService.markError(this.connection._id, err);
      logger.error({ err }, 'google calendar create event failed');
      throw new Error(`Google Calendar create failed: ${err}`);
    }
  }

  async cancel({ eventId, actorId = null }) {
    const token = await this._accessToken();
    const calendarId = this.config.calendarId || 'primary';
    try {
      await axios.delete(
        `${API_BASE}/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
        { headers: { Authorization: `Bearer ${token}` }, timeout: 8000 }
      );
      auditService.record({
        hospitalId: this.hospitalId, actorId,
        action: 'integration.gcal.delete_event',
        resourceType: 'GoogleCalendarEvent', resourceId: null,
        status: 'success',
        metadata: { eventId },
      }).catch(() => {});
      return { ok: true };
    } catch (e) {
      logger.error({ err: e.message, eventId }, 'gcal delete failed');
      throw new Error(`Google Calendar delete failed: ${e.message}`);
    }
  }
}

module.exports = GoogleCalendarConnector;