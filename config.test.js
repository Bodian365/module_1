const config = require("./config.json");

describe("Конфігурація додатку", () => {
  test("Конфігурація повинна містити правильний порт", () => {
    expect(config.port).toBeDefined();
    expect(typeof config.port).toBe("number");
  });

  test("Рівень контамінації (contamination_rate) має бути числом між 0 і 1", () => {
    expect(config.contamination_rate).toBeGreaterThan(0);
    expect(config.contamination_rate).toBeLessThan(1);
  });
});
