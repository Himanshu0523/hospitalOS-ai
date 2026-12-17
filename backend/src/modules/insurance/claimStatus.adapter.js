
// Adapter interface for fetching external claim status.
// Current implementation: no-op (returns null — manual status is authoritative).
// Replace with real TPA/NHCX/insurer API calls when available.

async function fetchExternalStatus(claim) {
  // TODO: call insurer API by claim.claimNumber / policyNumber
  // Example (pseudo):
  //   const res = await insurerClient.get(`/claims/${claim.claimNumber}`);
  //   return { status: mapStatus(res.status), approvedAmount: res.approvedAmount, ... };
  return null;
}

async function syncClaimStatus(hospitalId, claimId) {
  const InsuranceClaim = require('./insuranceClaim.model');
  const claim = await InsuranceClaim.findOne({ _id: claimId, hospitalId });
  if (!claim) throw new Error('Claim not found');

  const external = await fetchExternalStatus(claim);
  if (!external) return { synced: false, reason: 'No external status source configured' };

  // Update only if changed
  if (external.status && external.status !== claim.status) {
    claim.status = external.status;
    claim.approvedAmount = external.approvedAmount ?? claim.approvedAmount;
    claim.settledAmount = external.settledAmount ?? claim.settledAmount;
    if (external.decidedAt) claim.decidedAt = new Date(external.decidedAt);
    await claim.save();
  }
  return { synced: true, claim };
}

module.exports = { fetchExternalStatus, syncClaimStatus };