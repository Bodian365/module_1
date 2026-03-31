const express = require("express");
const multer = require("multer");
const fs = require("fs");
const csv = require("csv-parser");
const { IsolationForest } = require("isolation-forest");
const logger = require("./logger");
const config = require("./config.json");

const app = express();
const upload = multer({ dest: "uploads/" });

app.use(express.static("public"));

app.post("/api/analyze", upload.single("logfile"), (req, res) => {
  if (!req.file) {
    logger.error("Спроба аналізу без завантаженого файлу.");
    return res.status(400).json({ error: "Будь ласка, завантажте файл." });
  }

  // Перевірка на правильний формат (щоб відхилити .docx, .jpg тощо)
  if (!req.file.originalname.endsWith(".csv")) {
    logger.error("Завантажено файл невірного формату.");
    fs.unlinkSync(req.file.path); // Видаляємо помилковий файл з сервера
    return res
      .status(400)
      .json({ error: "Невірний формат файлу! Завантажте лише .csv." });
  } // Перевірка на порожній файл

  if (req.file.size === 0) {
    logger.error("Завантажено порожній файл.");
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: "Файл порожній. Перевірте дані." });
  }

  logger.info(`Отримано файл для аналізу: ${req.file.originalname}`);
  const results = [];
  const filePath = req.file.path;

  fs.createReadStream(filePath)
    .pipe(csv())
    .on("data", (data) => results.push(data))
    .on("end", () => {
      try {
        if (results.length === 0)
          throw new Error("Файл порожній або має невірний формат.");

        const keys = Object.keys(results[0]);
        if (keys.length < 2)
          throw new Error("Потрібно мінімум 2 колонки з даними.");

        const featureCol1 = keys[0];
        const featureCol2 = keys[1];

        const trainingData = results
          .map((row) => [
            parseFloat(row[featureCol1]),
            parseFloat(row[featureCol2]),
          ])
          .filter((row) => !isNaN(row[0]) && !isNaN(row[1]));

        logger.info("Дані успішно прочитано. Запуск Isolation Forest...");

        const forest = new IsolationForest();
        forest.fit(trainingData);
        const scores = forest.predict(trainingData);

        const sortedScores = [...scores].sort((a, b) => b - a);

        let anomaliesCount = Math.ceil(
          scores.length * config.contamination_rate,
        );
        if (anomaliesCount === 0) anomaliesCount = 1;

        const threshold = sortedScores[anomaliesCount - 1];

        const analyzedData = results.map((row, index) => {
          const isAnomaly = scores[index] >= threshold;
          return { ...row, is_anomaly: isAnomaly };
        });

        logger.info(
          `Аналіз завершено. Знайдено аномалій: ${analyzedData.filter((d) => d.is_anomaly).length}`,
        );

        fs.unlinkSync(filePath);

        res.json({
          success: true,
          data: analyzedData,
          columns: [featureCol1, featureCol2],
        });
      } catch (error) {
        logger.error(`Помилка під час аналізу: ${error.message}`);
        fs.unlinkSync(filePath);
        res.status(500).json({ error: error.message });
      }
    });
});

app.listen(config.port, () => {
  logger.info(
    `Програму запущено (версія ${config.version}). Сервер працює на http://localhost:${config.port}`,
  );
});
