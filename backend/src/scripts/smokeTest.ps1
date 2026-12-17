$Base = "http://localhost:5000/api/v1"

function Login($email, $pass) {
  $r = curl.exe -s -X POST "$Base/auth/login" -H "Content-Type: application/json" -d "{`"email`":`"$email`",`"password`":`"$pass`",`"hospitalCode`":`"HOSP001`"}" | ConvertFrom-Json
  return $r.data.accessToken
}

function H($t) { return @("Authorization: Bearer $t") }

# --- Setup: register supporting users ---
Register-UserIfMissing "rita@demo.test" "Rita@12345" "Rita Reception" "receptionist"
Register-UserIfMissing "phil@demo.test" "Phil@12345" "Phil Pharmacist" "pharmacist"
Register-UserIfMissing "lena@demo.test" "Lena@12345" "Lena Lab" "lab_technician"
Register-UserIfMissing "bea@demo.test"  "Bea@12345"  "Bea Billing" "billing_executive"

$admin = Login "admin@demo.test" "Admin@12345"
$recep = Login "rita@demo.test"  "Rita@12345"
$pharm = Login "phil@demo.test"  "Phil@12345"
$lab   = Login "lena@demo.test"  "Lena@12345"
$bill  = Login "bea@demo.test"   "Bea@12345"

# --- Patient via receptionist ---
$pat = curl.exe -s -X POST "$Base/patients" -H (H $recep) -H "Content-Type: application/json" `
  -d '{"firstName":"Ravi","lastName":"Kumar","gender":"male","dateOfBirth":"1985-02-14","phone":"9988776655"}' | ConvertFrom-Json
$patientId = $pat.data._id
Write-Host "Patient: $patientId"

# --- Appointment via receptionist ---
$appt = curl.exe -s -X POST "$Base/appointments" -H (H $recep) -H "Content-Type: application/json" `
  -d "{`"patientId`":`"$patientId`",`"doctorId`":`"$($admin)`",`"appointmentDate`":`"2026-07-01T10:00:00Z`",`"reason`":`"Checkup`"}"
# Doctor must be a real user id; use admin user id fetched via /me
$me = curl.exe -s "$Base/auth/me" -H (H $admin) | ConvertFrom-Json
$doctorId = $me.data.user.id
$appt = curl.exe -s -X POST "$Base/appointments" -H (H $recep) -H "Content-Type: application/json" `
  -d "{`"patientId`":`"$patientId`",`"doctorId`":`"$doctorId`",`"appointmentDate`":`"2026-07-01T10:00:00Z`"}" | ConvertFrom-Json
$apptId = $appt.data._id
Write-Host "Appointment: $apptId"

# --- Prescription by doctor (admin) ---
$rx = curl.exe -s -X POST "$Base/prescriptions" -H (H $admin) -H "Content-Type: application/json" `
  -d "{`"patientId`":`"$patientId`",`"appointmentId`":`"$apptId`",`"items`":[{`"medicineName`":`"Paracetamol`",`"dosage`":`"500mg`",`"frequency`":`"TID`",`"durationDays`":3,`"quantity`":9}]}" | ConvertFrom-Json
$rxId = $rx.data._id
Write-Host "Prescription: $rxId"

# --- Dispense by pharmacist ---
$d = curl.exe -s -X POST "$Base/prescriptions/$rxId/dispense" -H (H $pharm)
Write-Host "Dispense status: $($d | ConvertFrom-Json).data.status"

# --- Try: doctor tries to dispense (should be 403) ---
$try = curl.exe -s -o NUL -w "%{http_code}" -X POST "$Base/prescriptions/$rxId/dispense" -H (H $admin)
Write-Host "Doctor dispense attempt (expect 403): $try"

# --- Lab order by doctor ---
$labOrder = curl.exe -s -X POST "$Base/lab-orders" -H (H $admin) -H "Content-Type: application/json" `
  -d "{`"patientId`":`"$patientId`",`"tests`":[{`"code`":`"CBC`",`"name`":`"Complete Blood Count`",`"sampleType`":`"blood`"}],`"priority`":`"routine`"}" | ConvertFrom-Json
$labId = $labOrder.data._id
Write-Host "Lab order: $labId"

# --- Collect sample by lab tech ---
curl.exe -s -X POST "$Base/lab-orders/$labId/collect" -H (H $lab) -H "Content-Type: application/json" -d "{}" | Out-Null

# --- Enter results ---
curl.exe -s -X POST "$Base/lab-orders/$labId/results" -H (H $lab) -H "Content-Type: application/json" `
  -d '{"results":[{"code":"CBC","value":"7.2","unit":"g/dL","referenceRange":"13-17","flag":"low"}]}' | Out-Null

# --- Verify ---
$ver = curl.exe -s -X POST "$Base/lab-orders/$labId/verify" -H (H $lab) | ConvertFrom-Json
Write-Host "Lab status (expect verified): $($ver.data.status)"

# --- Medicine ---
$med = curl.exe -s -X POST "$Base/medicines" -H (H $pharm) -H "Content-Type: application/json" `
  -d '{"code":"PARA500","name":"Paracetamol 500mg","form":"tablet","unitPrice":2,"stock":100,"reorderLevel":20}' | ConvertFrom-Json
$medId = $med.data._id
Write-Host "Medicine: $medId"

# --- Stock adjust down below reorder ---
curl.exe -s -X POST "$Base/medicines/$medId/stock" -H (H $pharm) -H "Content-Type: application/json" `
  -d '{"delta":-85,"reason":"Dispensed"}' | Out-Null

# --- Invoice by billing exec ---
$inv = curl.exe -s -X POST "$Base/invoices" -H (H $bill) -H "Content-Type: application/json" `
  -d "{`"patientId`":`"$patientId`",`"items`":[{`"description`":`"Consultation`",`"category`":`"consultation`",`"quantity`":1,`"unitPrice`":500}],`"tax`":90}" | ConvertFrom-Json
$invId = $inv.data._id
Write-Host "Invoice: $invId / total=$($inv.data.total)"

# --- Payment ---
$paid = curl.exe -s -X POST "$Base/invoices/$invId/payments" -H (H $bill) -H "Content-Type: application/json" `
  -d '{"amount":590,"method":"upi"}' | ConvertFrom-Json
Write-Host "Invoice status (expect paid): $($paid.data.status) / balance=$($paid.data.balance)"

# --- Refund ---
$refunded = curl.exe -s -X POST "$Base/invoices/$invId/refunds" -H (H $bill) -H "Content-Type: application/json" `
  -d '{"amount":100,"reason":"Overcharge correction"}' | ConvertFrom-Json
Write-Host "Refund status: $($refunded.data.status)"

# --- Cross-role 403 tests ---
Write-Host "Recep attempts to read audit-logs (expect 403): $(curl.exe -s -o NUL -w "%{http_code}" "$Base/audit-logs" -H (H $recep))"
Write-Host "Lab tech attempts to create prescription (expect 403): $(curl.exe -s -o NUL -w "%{http_code}" -X POST "$Base/prescriptions" -H (H $lab) -H "Content-Type: application/json" -d "{}")"
Write-Host "Pharmacist attempts to create invoice (expect 403): $(curl.exe -s -o NUL -w "%{http_code}" -X POST "$Base/invoices" -H (H $pharm) -H "Content-Type: application/json" -d "{}")"