CREATE TABLE daily_counts (
  site TEXT NOT NULL,
  day TEXT NOT NULL,
  total INTEGER NOT NULL CHECK (total >= 0),
  PRIMARY KEY (site, day)
);
