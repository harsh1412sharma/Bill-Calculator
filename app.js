/***********************
 * CONFIG & HELPERS
 ***********************/
const prices = { 250: 20, 500: 30, 1000: 55 };

const today = () => new Date().toISOString().split("T")[0];

function calculateAmount(ml) {
  if (ml >= 1000) return (ml / 1000) * prices[1000];
  return prices[ml] || 0;
}

/***********************
 * STORAGE
 ***********************/
let customers = JSON.parse(localStorage.getItem("customers")) || [];
let entries = JSON.parse(localStorage.getItem("entries")) || [];

/***********************
 * INIT
 ***********************/
entryDate.value = today();
filterDate.value = today();
totalCustomers.textContent = customers.length;
renderEntries(today());
renderCustomers();

/***********************
 * ADD CUSTOMER
 ***********************/
customerForm.onsubmit = e => {
  e.preventDefault();

  const name = custName.value.trim();

  // prevent duplicate customer names
  if (customers.find(c => c.name === name)) {
    alert("Customer already exists");
    return;
  }

  customers.push({
    name,
    year: custYear.value.trim(),
    phone: custPhone.value.trim()
  });

  localStorage.setItem("customers", JSON.stringify(customers));
  totalCustomers.textContent = customers.length;
  customerForm.reset();
  renderCustomers();
};

/***********************
 * RENDER CUSTOMERS LIST
 ***********************/
function renderCustomers() {
  customersBody.innerHTML = "";

  if (customers.length === 0) {
    customersBody.innerHTML =
      `<tr><td colspan="4">No customers found</td></tr>`;
    return;
  }

  customers.forEach(c => {
    customersBody.innerHTML += `
      <tr>
        <td>${c.name}</td>
        <td>${c.year}</td>
        <td>${c.phone}</td>
        <td>
          <button class="danger" onclick="deleteCustomer('${c.name}')">
            Delete
          </button>
        </td>
      </tr>
    `;
  });
}

/***********************
 * DELETE CUSTOMER
 ***********************/
function deleteCustomer(name) {
  if (!confirm("Delete this customer and all related entries?")) return;

  customers = customers.filter(c => c.name !== name);
  entries = entries.filter(e => e.name !== name);

  localStorage.setItem("customers", JSON.stringify(customers));
  localStorage.setItem("entries", JSON.stringify(entries));

  totalCustomers.textContent = customers.length;
  renderCustomers();
  renderEntries(filterDate.value);
}

/***********************
 * ADD MILK ENTRY
 ***********************/
entryForm.onsubmit = e => {
  e.preventDefault();

  const name = entryName.value.trim();

  if (!customers.find(c => c.name === name)) {
    alert("Customer not found. Please add customer first.");
    return;
  }

  entries.push({
    id: Date.now(),
    name,
    qty: Number(entryQty.value),
    status: entryStatus.value,
    date: entryDate.value
  });

  localStorage.setItem("entries", JSON.stringify(entries));
  entryForm.reset();
  entryDate.value = today();
  renderEntries(filterDate.value);
};

/***********************
 * RENDER ENTRIES BY DATE
 ***********************/
function renderEntries(date) {
  entriesBody.innerHTML = "";

  let totalMl = 0;
  let totalAmt = 0;

  const dayEntries = entries.filter(e => e.date === date);

  if (dayEntries.length === 0) {
    entriesBody.innerHTML =
      `<tr><td colspan="5">No entries found</td></tr>`;
  }

  dayEntries.forEach(e => {
    entriesBody.innerHTML += `
      <tr>
        <td>${e.name}</td>
        <td>${e.qty}</td>
        <td>${e.status}</td>
        <td>${e.date}</td>
        <td>
          <button class="danger" onclick="deleteEntry(${e.id})">
            Delete
          </button>
        </td>
      </tr>
    `;

    if (e.status === "Delivered") {
      totalMl += e.qty;
      totalAmt += calculateAmount(e.qty);
    }
  });

  todayMilk.textContent = (totalMl / 1000) + " L";
  todayAmount.textContent = "Rs. " + totalAmt;
}

/***********************
 * DELETE ENTRY
 ***********************/
function deleteEntry(id) {
  if (!confirm("Delete this entry?")) return;

  entries = entries.filter(e => e.id !== id);
  localStorage.setItem("entries", JSON.stringify(entries));
  renderEntries(filterDate.value);
}

/***********************
 * DATE FILTER
 ***********************/
filterDate.onchange = () => {
  renderEntries(filterDate.value);
};

/***********************
 * BILL CALCULATION
 ***********************/
let lastBillData = null;

billForm.onsubmit = e => {
  e.preventDefault();

  let total = 0;
  let ml = 0;
  let billEntries = [];

  entries.forEach(e => {
    if (
      e.name === billName.value &&
      e.status === "Delivered" &&
      e.date >= fromDate.value &&
      e.date <= toDate.value
    ) {
      ml += e.qty;
      total += calculateAmount(e.qty);
      billEntries.push(e);
    }
  });

  billResult.innerHTML = `
    <p><strong>Total Milk:</strong> ${ml / 1000} L</p>
    <p><strong>Total Amount:</strong> Rs. ${total}</p>
  `;

  lastBillData = { billEntries, total, ml };
  billPdfBtn.style.display = "block";
};

/***********************
 * PROFESSIONAL BILL PDF
 ***********************/
billPdfBtn.onclick = () => {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  const customer = billName.value;
  const from = fromDate.value;
  const to = toDate.value;

  let y = 20;

  doc.setFontSize(16);
  doc.text("Milk Bill Invoice", 105, y, { align: "center" });

  y += 10;
  doc.setFontSize(11);
  doc.text(`Customer: ${customer}`, 14, y);
  doc.text(`Period: ${from} to ${to}`, 140, y);

  y += 5;
  doc.line(14, y, 196, y);
  y += 10;

  doc.text("Date", 14, y);
  doc.text("Qty (ml)", 70, y);
  doc.text("Rate (Rs.)", 120, y);
  doc.text("Amount (Rs.)", 160, y);

  y += 3;
  doc.line(14, y, 196, y);
  y += 7;

  lastBillData.billEntries.forEach(e => {
    const rate = e.qty >= 1000 ? prices[1000] : prices[e.qty] || 0;
    const amount = calculateAmount(e.qty);

    doc.text(e.date, 14, y);
    doc.text(String(e.qty), 80, y, { align: "right" });
    doc.text(String(rate), 135, y, { align: "right" });
    doc.text(String(amount), 185, y, { align: "right" });

    y += 7;

    if (y > 270) {
      doc.addPage();
      y = 20;
    }
  });

  y += 5;
  doc.line(120, y, 196, y);
  y += 7;

  doc.text("Total Milk:", 120, y);
  doc.text(`${lastBillData.ml / 1000} L`, 185, y, { align: "right" });

  y += 6;
  doc.text("Total Amount:", 120, y);
  doc.setFontSize(12);
  doc.text(`Rs. ${lastBillData.total}`, 185, y, { align: "right" });

  y += 15;
  doc.setFontSize(9);
  doc.text(
    "This is a system generated invoice. No signature required.",
    105,
    y,
    { align: "center" }
  );

  doc.save(`${customer}-milk-bill.pdf`);
};

/***********************
 * DAY ENTRIES PDF
 ***********************/
exportDayPdf.onclick = () => {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  let y = 20;
  const date = filterDate.value;

  doc.setFontSize(14);
  doc.text(`Milk Entries - ${date}`, 105, 10, { align: "center" });

  y += 10;

  doc.setFontSize(11);
  doc.text("Name", 14, y);
  doc.text("Qty (ml)", 80, y);
  doc.text("Status", 140, y);

  y += 3;
  doc.line(14, y, 196, y);
  y += 7;

  entries
    .filter(e => e.date === date)
    .forEach(e => {
      doc.text(e.name, 14, y);
      doc.text(String(e.qty), 90, y, { align: "right" });
      doc.text(e.status, 140, y);
      y += 7;
    });

  doc.save(`entries-${date}.pdf`);
};
