/**
 * Standardized API response wrapper.
 * Ensures every success response follows the same shape.
 */
class ApiResponse {
  /**
   * @param {number} statusCode — HTTP status code
   * @param {string} message — Human-readable message
   * @param {*} data — Response payload
   */
  constructor(statusCode, message = "Success", data = null) {
    this.success = statusCode < 400;
    this.message = message;
    this.data = data;
  }
}

module.exports = { ApiResponse };
