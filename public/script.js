document.addEventListener("DOMContentLoaded", () => {
  const fileInput = document.getElementById("fileInput");
  const analyzeBtn = document.getElementById("analyzeBtn");
  const downloadBtn = document.getElementById("downloadBtn");
  const statusDiv = document.getElementById("status");
  let chartInstance = null;
  let analyzedData = null;

  analyzeBtn.addEventListener("click", async () => {
    const file = fileInput.files[0];
    if (!file) {
      showStatus("Помилка: Виберіть CSV файл перед аналізом!", "error");
      return;
    }

    const formData = new FormData();
    formData.append("logfile", file);

    showStatus("Йде аналіз даних. Зачекайте...", "");
    downloadBtn.disabled = true;

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok)
        throw new Error(result.error || "Невідома помилка сервера");

      analyzedData = result.data;
      const anomaliesCount = analyzedData.filter((d) => d.is_anomaly).length;

      showStatus(
        `Успіх! Знайдено підозрілих записів (аномалій): ${anomaliesCount}`,
        "success",
      );
      drawChart(result.data, result.columns[0], result.columns[1]);
      downloadBtn.disabled = false;
    } catch (error) {
      showStatus(`Помилка: ${error.message}`, "error");
    }
  });

  downloadBtn.addEventListener("click", () => {
    if (!analyzedData) return;

    // Формуємо CSV тільки з аномалій
    const anomalies = analyzedData.filter((d) => d.is_anomaly);
    if (anomalies.length === 0) {
      alert("Аномалій не знайдено, звіт порожній.");
      return;
    }

    const keys = Object.keys(anomalies[0]);
    const csvContent = [
      keys.join(","), // Заголовки
      ...anomalies.map((row) => keys.map((k) => row[k]).join(",")), // Дані
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "anomaly_report.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  });

  function showStatus(message, className) {
    statusDiv.textContent = message;
    statusDiv.className = className;
  }

  function drawChart(data, colX, colY) {
    const ctx = document.getElementById("anomalyChart").getContext("2d");

    if (chartInstance) chartInstance.destroy(); // Очищаємо старий графік

    const normalPoints = data
      .filter((d) => !d.is_anomaly)
      .map((d) => ({ x: d[colX], y: d[colY] }));
    const anomalyPoints = data
      .filter((d) => d.is_anomaly)
      .map((d) => ({ x: d[colX], y: d[colY] }));

    chartInstance = new Chart(ctx, {
      type: "scatter",
      data: {
        datasets: [
          {
            label: "Нормальна поведінка",
            data: normalPoints,
            backgroundColor: "rgba(54, 162, 235, 0.5)",
            pointRadius: 4,
          },
          {
            label: "Аномалії (Підозрілі)",
            data: anomalyPoints,
            backgroundColor: "rgba(255, 99, 132, 1)",
            pointStyle: "crossRot",
            pointRadius: 8,
            pointBorderWidth: 2,
          },
        ],
      },
      options: {
        scales: {
          x: { title: { display: true, text: colX } },
          y: { title: { display: true, text: colY } },
        },
      },
    });
  }
});
