$ErrorActionPreference = "Stop"
$Base = "http://localhost:5000/api/v1"

function Login($email, $pass) {
  (Invoke-RestMethod -Method POST -Uri "$Base/auth/login" -ContentType "application/json" `
    -Body (@{ email = $email; password = $pass; hospitalCode = "HOSP001" } | ConvertTo-Json)).data.accessToken
}
function Head($t) { @{ Authorization = "Bearer $t" } }
function POST($path, $token, $body) {
  Invoke-RestMethod -Method POST -Uri "$Base$path" -Headers (Head $token) `
    -ContentType "application/json" -Body ($body | ConvertTo-Json -Depth 8)
}
function GET($path, $token) {
  Invoke-RestMethod -Method GET -Uri "$Base$path" -Headers (Head $token)
}
function Test-Code($path, $token, $method, $body) {
  try {
    if ($body) { Invoke-RestMethod -Method $method -Uri "$Base$path" -Headers (Head $token) -ContentType "application/json" -Body ($body | ConvertTo-Json -Depth 8) | Out-Null }
    else       { Invoke-RestMethod -Method $method -Uri "$Base$path" -Headers (Head $token) | Out-Null }
    return 200
  } catch {
    return [int]$_.Exception.Response.StatusCode.value__
  }
}

#  0. Login as admin 
Write-Host "`n[1] Login as admin..."
$tok = Login "admin@demo.test" "Admin@12345"
Write-Host "    token length: $($tok.Length)"
if (-not $tok) { throw "Login failed — check seed step 2 completed" }

# Get admin's own user id (used as doctorId)
$me = GET "/auth/me" $tok
$adminId = $me.data.user.id
Write-Host "    adminId: $adminId"

#  1. Create patient 
Write-Host "`n[2] Create patient..."
$pat = POST "/patients" $tok @{
  firstName="Ravi"; lastName="Kumar"; gender="male"
  dateOfBirth="1985-02-14"; phone="9988776655"
}
$patientId = $pat.data._id
Write-Host "    patientId: $patientId  mrn: $($pat.data.mrn)"

#  2. Create appointment 
Write-Host "`n[3] Create appointment..."
$appt = POST "/appointments" $tok @{
  patientId=$patientId; doctorId=$adminId
  appointmentDate="2026-07-01T10:00:00Z"
  reason="Checkup"
}
$apptId = $appt.data._id
Write-Host "    apptId: $apptId"

#  3. Create prescription (doctor) 
Write-Host "`n[4] Create prescription..."
$rx = POST "/prescriptions" $tok @{
  patientId=$patientId; appointmentId=$apptId
  items=@(@{ medicineName="Amoxicillin"; dosage="500mg"; frequency="TID"; durationDays=5; quantity=15 })
}
$rxId = $rx.data._id
Write-Host "    prescription: $rxId  status: $($rx.data.status)"

#  4. Dispense (same super_admin, permitted) 
Write-Host "`n[5] Dispense prescription..."
$disp = POST "/prescriptions/$rxId/dispense" $tok @{}
Write-Host "    status: $($disp.data.status)"

#  5. Lab order lifecycle 
Write-Host "`n[6] Lab order lifecycle..."
$lab = POST "/lab-orders" $tok @{
  patientId=$patientId
  tests=@(@{ code="CBC"; name="Complete Blood Count"; sampleType="blood" })
  priority="routine"
}
$labId = $lab.data._id
Write-Host "    labId: $labId  status: $($lab.data.status)"

$c = POST "/lab-orders/$labId/collect" $tok @{}
Write-Host "    after collect: $($c.data.status)"

$r = POST "/lab-orders/$labId/results" $tok @{
  results=@(@{ code="CBC"; value="14"; unit="g/dL"; referenceRange="13-17"; flag="normal" })
}
Write-Host "    after results: $($r.data.status)"

$v = POST "/lab-orders/$labId/verify" $tok @{}
Write-Host "    after verify:  $($v.data.status)"

#  6. Medicine + stock 
Write-Host "`n[7] Medicine..."
$med = POST "/medicines" $tok @{
  code="PARA500"; name="Paracetamol 500mg"; form="tablet"
  unitPrice=2; stock=100; reorderLevel=20
}
$medId = $med.data._id
Write-Host "    medId: $medId  stock: $($med.data.stock)"

$st = POST "/medicines/$medId/stock" $tok @{ delta=-85; reason="Dispensed" }
Write-Host "    after adjustment: $($st.data.stock)  (should trigger low_stock at <=20)"

#  7. Invoice → payment → refund 
Write-Host "`n[8] Invoice → payment → refund..."
$inv = POST "/invoices" $tok @{
  patientId=$patientId
  items=@(@{ description="Consultation"; category="consultation"; quantity=1; unitPrice=500 })
  tax=90
}
$invId = $inv.data._id
Write-Host "    invId: $invId  total: $($inv.data.total)  status: $($inv.data.status)"

$pay = POST "/invoices/$invId/payments" $tok @{ amount=590; method="upi" }
Write-Host "    after payment: status=$($pay.data.status)  balance=$($pay.data.balance)"

$ref = POST "/invoices/$invId/refunds" $tok @{ amount=100; reason="Overcharge correction" }
Write-Host "    after refund:  status=$($ref.data.status)  balance=$($ref.data.balance)"

#  8. Security 403 checks 
Write-Host "`n[9] Security role checks..."
$recep = Login "rita@demo.test" "Rita@12345"
$lab_  = Login "lena@demo.test" "Lena@12345"
$pharm = Login "phil@demo.test" "Phil@12345"

Write-Host "    receptionist → GET /audit-logs       : $(Try-Code '/audit-logs' $recep 'GET' $null)  (expect 403)"
Write-Host "    lab tech     → POST /prescriptions   : $(Try-Code '/prescriptions' $lab_ 'POST' @{})  (expect 403)"
Write-Host "    pharmacist   → POST /invoices        : $(Try-Code '/invoices' $pharm 'POST' @{})  (expect 403)"

#  9. Audit trail 
Write-Host "`n[10] Audit trail (last 15)..."
$audit = GET "/audit-logs?limit=15" $tok
$audit.data.items | Select-Object -First 15 | Format-Table action, resourceType, status -AutoSize

Write-Host "`n✅ Smoke test complete."