// API endpoint para obtener las contribuciones de GitHub sin exponer el token
// El token solo se lee en el servidor mediante process.env.GITHUB_ACCESS_TOKEN

const GITHUB_USERNAME = "420btc";

const CONTRIBUTIONS_QUERY = `
  query ($username: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $username) {
      contributionsCollection(from: $from, to: $to) {
        contributionCalendar {
          weeks {
            contributionDays {
              contributionCount
              contributionLevel
              date
            }
          }
          totalContributions
        }
      }
    }
  }
`;

const mapContributionLevel = (level) => {
  switch (level) {
    case "FIRST_QUARTILE":
      return 1;
    case "SECOND_QUARTILE":
      return 2;
    case "THIRD_QUARTILE":
      return 3;
    case "FOURTH_QUARTILE":
      return 4;
    default:
      return 0;
  }
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método no permitido" });
  }

  const token = process.env.GITHUB_ACCESS_TOKEN;
  if (!token) {
    return res.status(500).json({ error: "Token de GitHub no configurado en el servidor" });
  }

  const { fromDate, toDate } = req.body || {};
  if (!fromDate || !toDate) {
    return res.status(400).json({ error: "Se requieren fromDate y toDate" });
  }

  try {
    const response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "portfolio-420btc",
      },
      body: JSON.stringify({
        query: CONTRIBUTIONS_QUERY,
        variables: {
          username: GITHUB_USERNAME,
          from: `${fromDate}T00:00:00Z`,
          to: `${toDate}T23:59:59Z`,
        },
      }),
    });

    const result = await response.json();

    if (!response.ok || result.errors) {
      return res.status(502).json({ error: "Error al consultar GitHub" });
    }

    const user = result.data?.user;
    if (!user?.contributionsCollection) {
      return res.status(502).json({ error: "Datos incompletos recibidos de GitHub" });
    }

    const contributions = user.contributionsCollection.contributionCalendar.weeks
      .flatMap((week) => week.contributionDays)
      .map((day) => ({
        date: day.date,
        count: day.contributionCount,
        level: mapContributionLevel(day.contributionLevel),
      }));

    return res.status(200).json({
      contributions,
      totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
    });
  } catch (error) {
    return res.status(500).json({ error: "Error interno al consultar GitHub" });
  }
}
