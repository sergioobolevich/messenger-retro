// Adaptador de desarrollo para las operaciones de D1 usadas por el servicio XMPP.
export function sqliteD1(database) {
  function prepare(sql, args = []) {
    const statement = database.prepare(sql)
    function execute() {
      const results = statement.all(...args)
      const changes = statement.columns().length ? 0 : database.prepare('SELECT changes() n').get().n
      return { success: true, results, meta: { changes } }
    }
    return {
      bind: (...values) => prepare(sql, values),
      async first(key) {
        const row = statement.get(...args)
        if (!row) return null
        return key === undefined ? row : row[key]
      },
      async all() {
        return execute()
      },
      async run() {
        return execute()
      },
      execute,
    }
  }
  return {
    prepare,
    async batch(statements) {
      database.exec('BEGIN IMMEDIATE')
      try {
        const result = statements.map((statement) => statement.execute())
        database.exec('COMMIT')
        return result
      } catch (error) {
        database.exec('ROLLBACK')
        throw error
      }
    },
  }
}
