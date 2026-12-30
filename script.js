
const $ = id => document.getElementById(id);

const today = new Date().toISOString().split("T")[0];

let students = JSON.parse(localStorage.getItem("ap_students")) || [
  {id:1,name:"Aarav Sharma",roll:"101",className:"5",section:"A",parent:"Mr. Sharma"},
  {id:2,name:"Priya Patel",roll:"102",className:"5",section:"A",parent:"Mrs. Patel"},
  {id:3,name:"Rahul Kumar",roll:"103",className:"5",section:"A",parent:"Mr. Kumar"},
  {id:4,name:"Ananya Singh",roll:"201",className:"6",section:"B",parent:"Mr. Singh"},
  {id:5,name:"Arjun Reddy",roll:"202",className:"6",section:"B",parent:"Mrs. Reddy"},
  {id:6,name:"Meera Nair",roll:"301",className:"7",section:"A",parent:"Mr. Nair"}
];

let classes = JSON.parse(localStorage.getItem("ap_classes")) || [
  {id:1,name:"5",section:"A",teacher:"Ms. Priya"},
  {id:2,name:"6",section:"B",teacher:"Mr. Kumar"},
  {id:3,name:"7",section:"A",teacher:"Ms. Anjali"}
];

let attendance = JSON.parse(localStorage.getItem("ap_attendance")) || [
  {id:1,studentId:1,date:today,status:"Present"},
  {id:2,studentId:2,date:today,status:"Absent"},
  {id:3,studentId:3,date:today,status:"Late"},
  {id:4,studentId:4,date:today,status:"Present"},
  {id:5,studentId:5,date:today,status:"Leave"}
];

let leaves = JSON.parse(localStorage.getItem("ap_leaves")) || [
  {id:1,studentId:2,from:today,to:today,reason:"Medical appointment",status:"Pending"}
];

let notifications = [];
let weeklyChart, statusChart, trendChart;
let modalAction = null;
let toastTimer;

function saveData() {
  localStorage.setItem("ap_students",JSON.stringify(students));
  localStorage.setItem("ap_classes",JSON.stringify(classes));
  localStorage.setItem("ap_attendance",JSON.stringify(attendance));
  localStorage.setItem("ap_leaves",JSON.stringify(leaves));
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}

function showToast(message) {
  $("toast").textContent=message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$("toast").classList.remove("show"),2600);
}

function studentName(id) {
  return students.find(s=>s.id===Number(id))?.name || "Deleted student";
}

function studentById(id) {
  return students.find(s=>s.id===Number(id));
}

function studentAvatar(name) {
  return escapeHTML(name.split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase());
}

function badge(status) {
  return `<span class="status status-${escapeHTML(status)}">${escapeHTML(status)}</span>`;
}

function studentCell(s) {
  return `<div class="student-cell">
    <div class="table-avatar">${studentAvatar(s.name)}</div>
    <div><strong>${escapeHTML(s.name)}</strong><small>Student ID: STU-${s.id}</small></div>
  </div>`;
}

// LOGIN
$("loginForm").addEventListener("submit",e=>{
  e.preventDefault();
  if($("loginEmail").value==="admin@attendpro.com" && $("loginPassword").value==="admin123") {
    $("loginScreen").classList.add("hidden");
    $("app").classList.remove("hidden");
    sessionStorage.setItem("ap_logged","true");
    initialize();
    showToast("Welcome to AttendPro!");
  } else showToast("Invalid email or password");
});

$("logoutBtn").addEventListener("click",()=>{
  sessionStorage.removeItem("ap_logged");
  $("app").classList.add("hidden");
  $("loginScreen").classList.remove("hidden");
  $("loginPassword").value="";
});

if(sessionStorage.getItem("ap_logged")==="true") {
  $("loginScreen").classList.add("hidden");
  $("app").classList.remove("hidden");
  initialize();
}

// NAVIGATION
const pageInfo = {
  dashboard:["Dashboard","Welcome back! Here's your attendance overview."],
  students:["Students","Manage student information and records."],
  classes:["Classes","Manage classes and sections."],
  attendance:["Daily Attendance","Mark and update student attendance."],
  reports:["Attendance Reports","Review and export attendance records."],
  history:["Student History","Individual student attendance history."],
  analytics:["Analytics & Insights","Attendance patterns and performance."],
  leaves:["Leave Management","Review student leave applications."],
  notifications:["Notifications","Simulated parent attendance alerts."]
};

function showPage(page) {
  if(!pageInfo[page]) return;
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  $(page).classList.add("active");
  document.querySelectorAll(".nav-link").forEach(link=>link.classList.toggle("active",link.dataset.page===page));
  $("pageTitle").textContent=pageInfo[page][0];
  $("pageSubtitle").textContent=pageInfo[page][1];
  $("sidebar").classList.remove("open");
  renderAll();
}

document.querySelectorAll("[data-page]").forEach(el=>{
  el.addEventListener("click",e=>{
    e.preventDefault();
    showPage(el.dataset.page);
  });
});

$("menuToggle").addEventListener("click",()=>$("sidebar").classList.toggle("open"));

$("themeToggle").addEventListener("click",()=>{
  document.body.classList.toggle("dark");
  const dark=document.body.classList.contains("dark");
  $("themeToggle").innerHTML=dark?
    '<i class="fa-solid fa-sun"></i> Light Mode':
    '<i class="fa-solid fa-moon"></i> Dark Mode';
  localStorage.setItem("ap_dark",dark);
});

if(localStorage.getItem("ap_dark")==="true") {
  document.body.classList.add("dark");
  $("themeToggle").innerHTML='<i class="fa-solid fa-sun"></i> Light Mode';
}

function initialize() {
  $("todayDate").textContent=new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
  $("attendanceDate").value=today;
  $("reportDate").value="";
  populateClassFilters();
  renderAll();
}

function populateClassFilters() {
  const options=classes.map(c=>`<option value="${escapeHTML(c.name+"-"+c.section)}">Class ${escapeHTML(c.name)} - ${escapeHTML(c.section)}</option>`).join("");
  ["studentClassFilter","attendanceClassFilter","reportClassFilter"].forEach(id=>{
    const select=$(id);
    const old=select.value;
    select.innerHTML='<option value="">All Classes</option>'+options;
    select.value=old;
  });

  $("historyStudent").innerHTML='<option value="">Select a student</option>'+
    students.map(s=>`<option value="${s.id}">${escapeHTML(s.name)} (${escapeHTML(s.roll)})</option>`).join("");
}

function recordsForDate(date) {
  return attendance.filter(a=>a.date===date);
}

function getTodayCounts() {
  const records=recordsForDate(today);
  return {
    Present:records.filter(a=>a.status==="Present").length,
    Absent:records.filter(a=>a.status==="Absent").length,
    Late:records.filter(a=>a.status==="Late").length,
    Leave:records.filter(a=>a.status==="Leave").length
  };
}

// DASHBOARD
function renderDashboard() {
  const counts=getTodayCounts();
  const total=students.length;
  const marked=Object.values(counts).reduce((a,b)=>a+b,0);
  const rate=total?Math.round((counts.Present+counts.Late)/total*100):0;

  $("totalStudents").textContent=total;
  $("presentCount").textContent=counts.Present;
  $("absentCount").textContent=counts.Absent;
  $("attendanceRate").textContent=rate+"%";

  const recent=[...attendance].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,7);
  $("recentAttendance").innerHTML=recent.length?recent.map(a=>{
    const s=studentById(a.studentId);
    if(!s)return "";
    return `<tr><td>${studentCell(s)}</td><td>${escapeHTML(s.className)}-${escapeHTML(s.section)}</td><td>${escapeHTML(a.date)}</td><td>${badge(a.status)}</td></tr>`;
  }).join(""):'<tr><td colspan="4">No attendance records available.</td></tr>';

  renderCharts();
}

function renderCharts() {
  if(typeof Chart==="undefined") return;
  const counts=getTodayCounts();

  if(weeklyChart) weeklyChart.destroy();
  if(statusChart) statusChart.destroy();

  const days=[];
  const values=[];
  for(let i=6;i>=0;i--) {
    const d=new Date();
    d.setDate(d.getDate()-i);
    const key=d.toISOString().split("T")[0];
    days.push(d.toLocaleDateString("en-IN",{weekday:"short"}));
    const records=recordsForDate(key);
    values.push(records.filter(r=>r.status==="Present"||r.status==="Late").length);
  }

  weeklyChart=new Chart($("weeklyChart"),{
    type:"line",
    data:{labels:days,datasets:[{
      label:"Present",
      data:values,
      borderColor:"#10b981",
      backgroundColor:"rgba(16,185,129,.12)",
      fill:true,tension:.4,
      pointRadius:4,pointBackgroundColor:"#10b981"
    }]},
    options:{responsive:true,maintainAspectRatio:false,
      plugins:{legend:{display:false}},
      scales:{y:{beginAtZero:true,ticks:{precision:0},grid:{color:"#edf2ee"}},x:{grid:{display:false}}}}
  });

  statusChart=new Chart($("statusChart"),{
    type:"doughnut",
    data:{labels:["Present","Absent","Late","Leave"],
      datasets:[{data:[counts.Present,counts.Absent,counts.Late,counts.Leave],
        backgroundColor:["#10b981","#ef6464","#f5a623","#8b9bf4"],
        borderWidth:3,borderColor:"#ffffff"}]},
    options:{responsive:true,maintainAspectRatio:false,cutout:"70%",
      plugins:{legend:{display:false}}}
  });
}

// STUDENTS
function renderStudents() {
  const search=$("studentSearch").value.toLowerCase();
  const filter=$("studentClassFilter").value;

  const list=students.filter(s=>{
    const match=(s.name+" "+s.roll).toLowerCase().includes(search);
    return match&&(!filter||s.className+"-"+s.section===filter);
  });

  $("studentTable").innerHTML=list.length?list.map(s=>`
    <tr>
      <td>${studentCell(s)}</td>
      <td>${escapeHTML(s.roll)}</td>
      <td>${escapeHTML(s.className)}</td>
      <td>${escapeHTML(s.section)}</td>
      <td>${escapeHTML(s.parent)}</td>
      <td>
        <button class="action-btn" onclick="editStudent(${s.id})" title="Edit"><i class="fa-solid fa-pen"></i></button>
        <button class="action-btn delete" onclick="deleteStudent(${s.id})" title="Delete"><i class="fa-solid fa-trash"></i></button>
      </td>
    </tr>`).join(""):'<tr><td colspan="6">No students found.</td></tr>';
}

$("studentSearch").addEventListener("input",renderStudents);
$("studentClassFilter").addEventListener("change",renderStudents);

function studentFields(s={}) {
  return `
    <div class="field full"><label>Student Name</label><input name="name" required value="${escapeHTML(s.name||"")}" placeholder="Enter full name"></div>
    <div class="field"><label>Roll Number</label><input name="roll" required value="${escapeHTML(s.roll||"")}" placeholder="Roll number"></div>
    <div class="field"><label>Class</label><select name="className" required>${Array.from({length:10},(_,i)=>i+1).map(n=>`<option ${String(n)===String(s.className)?"selected":""}>${n}</option>`).join("")}</select></div>
    <div class="field"><label>Section</label><select name="section">${["A","B","C"].map(x=>`<option ${x===s.section?"selected":""}>${x}</option>`).join("")}</select></div>
    <div class="field"><label>Parent Name</label><input name="parent" value="${escapeHTML(s.parent||"")}" placeholder="Parent name"></div>`;
}

function editStudent(id) {
  const s=studentById(id);
  openModal("Edit Student",studentFields(s),data=>{
    if(students.some(x=>x.roll===data.roll&&x.id!==id)) return showToast("Roll number already exists");
    Object.assign(s,data);
    saveData();renderAll();showToast("Student updated successfully");
  });
}

function deleteStudent(id) {
  if(!confirm("Delete this student and their attendance records?"))return;
  students=students.filter(s=>s.id!==id);
  attendance=attendance.filter(a=>a.studentId!==id);
  leaves=leaves.filter(l=>l.studentId!==id);
  saveData();renderAll();showToast("Student deleted");
}

$("addStudentBtn").addEventListener("click",()=>{
  openModal("Add New Student",studentFields(),data=>{
    if(students.some(s=>s.roll===data.roll))return showToast("Roll number already exists");
    students.push({...data,id:Date.now()});
    saveData();renderAll();showToast("Student added successfully");
  });
});

// CLASSES
function renderClasses() {
  $("classGrid").innerHTML=classes.map(c=>{
    const count=students.filter(s=>s.className===c.name&&s.section===c.section).length;
    return `<div class="class-card">
      <h3>Class ${escapeHTML(c.name)} - ${escapeHTML(c.section)}</h3>
      <p>Class Teacher: ${escapeHTML(c.teacher)}</p>
      <div class="class-count">${count}</div>
      <div class="class-footer"><small>Students enrolled</small>
        <button class="action-btn delete" onclick="deleteClass(${c.id})"><i class="fa-solid fa-trash"></i></button>
      </div>
    </div>`;
  }).join("")||'<div class="empty-state">No classes created yet.</div>';
}

$("addClassBtn").addEventListener("click",()=>{
  openModal("Create Class",`
    <div class="field"><label>Class</label><select name="name">${Array.from({length:10},(_,i)=>`<option>${i+1}</option>`).join("")}</select></div>
    <div class="field"><label>Section</label><select name="section"><option>A</option><option>B</option><option>C</option></select></div>
    <div class="field full"><label>Class Teacher</label><input name="teacher" required placeholder="Teacher name"></div>`,data=>{
      if(classes.some(c=>c.name===data.name&&c.section===data.section))return showToast("Class already exists");
      classes.push({...data,id:Date.now()});
      saveData();renderAll();showToast("Class created successfully");
    });
});

function deleteClass(id) {
  const c=classes.find(x=>x.id===id);
  if(students.some(s=>s.className===c.name&&s.section===c.section))return showToast("Remove enrolled students first");
  if(!confirm("Delete this class?"))return;
  classes=classes.filter(x=>x.id!==id);
  saveData();renderAll();showToast("Class deleted");
}

// DAILY ATTENDANCE
function renderAttendance() {
  const date=$("attendanceDate").value||today;
  const filter=$("attendanceClassFilter").value;

  const list=students.filter(s=>!filter||s.className+"-"+s.section===filter);
  $("attendanceTable").innerHTML=list.map(s=>{
    const record=attendance.find(a=>a.studentId===s.id&&a.date===date);
    const status=record?.status||"Present";
    return `<tr>
      <td>${studentCell(s)}</td>
      <td>${escapeHTML(s.roll)}</td>
      <td>${escapeHTML(s.className)}-${escapeHTML(s.section)}</td>
      <td><select class="attendance-select" data-student="${s.id}">
        ${["Present","Absent","Late","Leave"].map(x=>`<option ${x===status?"selected":""}>${x}</option>`).join("")}
      </select></td>
    </tr>`;
  }).join("")||'<tr><td colspan="4">No students found.</td></tr>';
}

$("attendanceDate").addEventListener("change",renderAttendance);
$("attendanceClassFilter").addEventListener("change",renderAttendance);

$("markAllPresent").addEventListener("click",()=>{
  document.querySelectorAll(".attendance-select").forEach(s=>s.value="Present");
  showToast("All students marked present");
});

$("saveAttendanceBtn").addEventListener("click",()=>{
  const date=$("attendanceDate").value;
  if(!date)return showToast("Select a date first");
  document.querySelectorAll(".attendance-select").forEach(select=>{
    const studentId=Number(select.dataset.student);
    const existing=attendance.find(a=>a.studentId===studentId&&a.date===date);
    if(existing)existing.status=select.value;
    else attendance.push({id:Date.now()+studentId,studentId,date,status:select.value});
  });
  saveData();renderAll();showToast("Attendance saved successfully!");
});

// REPORTS
function filteredReports() {
  const date=$("reportDate").value;
  const classFilter=$("reportClassFilter").value;
  const status=$("reportStatusFilter").value;
  return attendance.filter(a=>{
    const s=studentById(a.studentId);
    if(!s)return false;
    return (!date||a.date===date)&&
      (!classFilter||s.className+"-"+s.section===classFilter)&&
      (!status||a.status===status);
  });
}

function renderReports() {
  const records=filteredReports();
  $("reportTable").innerHTML=records.map(a=>{
    const s=studentById(a.studentId);
    return `<tr><td>${escapeHTML(s.name)}</td><td>${escapeHTML(s.roll)}</td>
      <td>${escapeHTML(s.className)}-${escapeHTML(s.section)}</td>
      <td>${escapeHTML(a.date)}</td><td>${badge(a.status)}</td></tr>`;
  }).join("")||'<tr><td colspan="5">No matching attendance records.</td></tr>';

  $("reportSummary").innerHTML=["Present","Absent","Late","Leave"].map(status=>
    `<div class="summary-chip">${status}: ${records.filter(a=>a.status===status).length}</div>`
  ).join("");
}

["reportDate","reportClassFilter","reportStatusFilter"].forEach(id=>$(id).addEventListener("change",renderReports));

$("exportCSV").addEventListener("click",()=>{
  const records=filteredReports();
  if(!records.length)return showToast("No records to export");
  const rows=[["Student","Roll Number","Class","Section","Date","Status"]];
  records.forEach(a=>{
    const s=studentById(a.studentId);
    rows.push([s.name,s.roll,s.className,s.section,a.date,a.status]);
  });
  const csv=rows.map(row=>row.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url;link.download="AttendPro-Attendance-Report.csv";
  link.click();URL.revokeObjectURL(url);
  showToast("CSV report downloaded");
});

$("printReport").addEventListener("click",()=>window.print());

// STUDENT HISTORY
$("historyStudent").addEventListener("change",renderHistory);

function renderHistory() {
  const id=Number($("historyStudent").value);
  const s=studentById(id);
  if(!s) {
    $("historyContent").innerHTML='<div class="empty-state"><i class="fa-solid fa-user-clock"></i><p>Select a student to view attendance history.</p></div>';
    return;
  }
  const records=attendance.filter(a=>a.studentId===id).sort((a,b)=>b.date.localeCompare(a.date));
  const count=status=>records.filter(a=>a.status===status).length;
  const rate=records.length?Math.round((count("Present")+count("Late"))/records.length*100):0;

  $("historyContent").innerHTML=`
    <h3>${escapeHTML(s.name)}</h3>
    <p style="color:gray;margin-top:6px;font-size:11px">Roll: ${escapeHTML(s.roll)} · Class ${escapeHTML(s.className)}-${escapeHTML(s.section)}</p>
    <div class="history-stats">
      <div class="history-box"><span>Attendance Rate</span><strong>${rate}%</strong></div>
      <div class="history-box"><span>Present</span><strong>${count("Present")}</strong></div>
      <div class="history-box"><span>Absent</span><strong>${count("Absent")}</strong></div>
    </div>
    <div class="table-wrap"><table><thead><tr><th>Date</th><th>Status</th></tr></thead><tbody>
    ${records.map(a=>`<tr><td>${escapeHTML(a.date)}</td><td>${badge(a.status)}</td></tr>`).join("")||'<tr><td colspan="2">No attendance history yet.</td></tr>'}
    </tbody></table></div>`;
}

// ANALYTICS
function renderAnalytics() {
  const count=status=>attendance.filter(a=>a.status===status).length;
  $("analyticsPresent").textContent=count("Present");
  $("analyticsAbsent").textContent=count("Absent");
  $("analyticsLate").textContent=count("Late");
  $("analyticsLeave").textContent=count("Leave");

  if(typeof Chart==="undefined")return;
  if(trendChart)trendChart.destroy();

  const dates=[...new Set(attendance.map(a=>a.date))].sort().slice(-10);
  trendChart=new Chart($("trendChart"),{
    type:"bar",
    data:{
      labels:dates.map(d=>new Date(d+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"})),
      datasets:[
        {label:"Present",data:dates.map(d=>attendance.filter(a=>a.date===d&&a.status==="Present").length),backgroundColor:"#10b981",borderRadius:5},
        {label:"Absent",data:dates.map(d=>attendance.filter(a=>a.date===d&&a.status==="Absent").length),backgroundColor:"#ef6464",borderRadius:5},
        {label:"Late",data:dates.map(d=>attendance.filter(a=>a.date===d&&a.status==="Late").length),backgroundColor:"#f5a623",borderRadius:5}
      ]
    },
    options:{responsive:true,maintainAspectRatio:false,scales:{x:{stacked:true,grid:{display:false}},y:{stacked:true,beginAtZero:true,ticks:{precision:0}}}}
  });
}

// LEAVE MANAGEMENT
function renderLeaves() {
  $("leaveTable").innerHTML=leaves.map(l=>{
    const s=studentById(l.studentId);
    if(!s)return "";
    return `<tr><td>${escapeHTML(s.name)}</td><td>${escapeHTML(l.from)}</td><td>${escapeHTML(l.to)}</td>
      <td>${escapeHTML(l.reason)}</td><td>${badge(l.status)}</td><td>
      ${l.status==="Pending"?`
      <button class="action-btn" title="Approve" onclick="updateLeave(${l.id},'Approved')"><i class="fa-solid fa-check"></i></button>
      <button class="action-btn delete" title="Reject" onclick="updateLeave(${l.id},'Rejected')"><i class="fa-solid fa-xmark"></i></button>`:
      `<span style="color:#9aa69e;font-size:10px">Reviewed</span>`}
      </td></tr>`;
  }).join("")||'<tr><td colspan="6">No leave applications.</td></tr>';
}

$("addLeaveBtn").addEventListener("click",()=>{
  if(!students.length)return showToast("Add students first");
  openModal("New Leave Application",`
    <div class="field full"><label>Student</label><select name="studentId">${students.map(s=>`<option value="${s.id}">${escapeHTML(s.name)}</option>`).join("")}</select></div>
    <div class="field"><label>From Date</label><input type="date" name="from" required></div>
    <div class="field"><label>To Date</label><input type="date" name="to" required></div>
    <div class="field full"><label>Reason</label><input name="reason" required placeholder="Reason for leave"></div>`,data=>{
      if(data.to<data.from)return showToast("End date cannot be before start date");
      leaves.push({...data,studentId:Number(data.studentId),id:Date.now(),status:"Pending"});
      saveData();renderAll();showToast("Leave application created");
    });
});

function updateLeave(id,status) {
  const l=leaves.find(x=>x.id===id);
  if(!l)return;
  l.status=status;
  if(status==="Approved") {
    let d=new Date(l.from+"T00:00:00");
    const end=new Date(l.to+"T00:00:00");
    while(d<=end) {
      const date=d.toISOString().split("T")[0];
      const existing=attendance.find(a=>a.studentId===l.studentId&&a.date===date);
      if(existing)existing.status="Leave";
      else attendance.push({id:Date.now()+d.getTime(),studentId:l.studentId,date,status:"Leave"});
      d.setDate(d.getDate()+1);
    }
  }
  saveData();renderAll();showToast("Leave "+status.toLowerCase());
}

// NOTIFICATIONS
function renderNotifications() {
  $("notificationList").innerHTML=notifications.length?
    notifications.map(n=>`<div class="notification-item" style="padding:15px;border-bottom:1px solid var(--border)">
      <strong>${escapeHTML(n.title)}</strong><p style="color:gray;margin-top:6px;font-size:11px">${escapeHTML(n.message)}</p>
      <small style="color:#9aa69e">${escapeHTML(n.date)}</small>
    </div>`).join(""):'<div class="empty-state"><i class="fa-regular fa-bell"></i><p>No notifications generated yet.</p></div>';
}

$("sendAlertsBtn").addEventListener("click",()=>{
  const absent=attendance.filter(a=>a.date===today&&a.status==="Absent");
  if(!absent.length)return showToast("No absent students to notify");
  absent.forEach(a=>{
    const s=studentById(a.studentId);
    if(s)notifications.unshift({
      title:"Attendance Alert",
      message:`Simulated alert: ${s.name} (Roll ${s.roll}) is marked absent today. Parent: ${s.parent||"Not provided"}.`,
      date:today
    });
  });
  renderNotifications();showToast(absent.length+" simulated alerts generated");
});

// MODAL
function openModal(title,fields,onSave) {
  modalAction=onSave;
  $("modalTitle").textContent=title;
  $("modalFields").innerHTML=fields;
  $("modalOverlay").classList.add("show");
}

function closeModal() {
  $("modalOverlay").classList.remove("show");
  modalAction=null;
}

$("closeModal").addEventListener("click",closeModal);
$("cancelModal").addEventListener("click",closeModal);

$("modalForm").addEventListener("submit",e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.target).entries());
  if(modalAction)modalAction(data);
  closeModal();
});

$("modalOverlay").addEventListener("click",e=>{
  if(e.target===$("modalOverlay"))closeModal();
});

// RENDER EVERYTHING
function renderAll() {
  populateClassFilters();
  renderDashboard();
  renderStudents();
  renderClasses();
  renderAttendance();
  renderReports();
  renderHistory();
  renderAnalytics();
  renderLeaves();
  renderNotifications();
}
