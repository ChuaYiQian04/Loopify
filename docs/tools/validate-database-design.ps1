$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$diagramPath = Join-Path $projectRoot 'docs/diagrams/erd.drawio'
$documentPath = Join-Path $projectRoot 'docs/database-design.md'
$diagramText = [IO.File]::ReadAllText($diagramPath)
$documentText = [IO.File]::ReadAllText($documentPath)
[xml]$diagram = $diagramText
if ($diagramText.Contains('<!--')) { throw 'Unexpected XML comment' }
if (@($diagram.mxfile.diagram).Count -ne 9) { throw 'Expected master plus eight module pages' }

foreach ($page in $diagram.mxfile.diagram) {
    $cells = @($page.mxGraphModel.root.mxCell)
    $byId = @{}
    foreach ($cell in $cells) {
        if ($byId.ContainsKey($cell.id)) { throw "Duplicate cell id: $($cell.id)" }
        $byId[$cell.id] = $cell
    }
    if (-not $byId.ContainsKey('0') -or $byId['1'].parent -ne '0') { throw 'Invalid root layers' }
    foreach ($cell in $cells) {
        foreach ($attribute in @('parent', 'source', 'target')) {
            $reference = $cell.GetAttribute($attribute)
            if ($reference -and -not $byId.ContainsKey($reference)) { throw "Dangling reference: $reference" }
        }
    }
    $entities = @($cells | Where-Object { $_.id.StartsWith('entity_') })
    $fields = @($cells | Where-Object { $_.id.StartsWith('field_') })
    $edges = @($cells | Where-Object { $_.edge -eq '1' })
    foreach ($entity in $entities) {
        $tableName = $entity.id.Substring('entity_'.Length)
        $sectionPattern = '(?ms)^### ' + [Regex]::Escape($tableName) + '\r?\n(.*?)(?=^### |^## |\z)'
        $sectionMatch = [Regex]::Match($documentText, $sectionPattern)
        if (-not $sectionMatch.Success) { throw "Missing dictionary: $tableName" }
        $sectionText = $sectionMatch.Groups[1].Value
        $tableFields = @($fields | Where-Object { $_.parent -eq $entity.id })
        $dictionaryRows = @([Regex]::Matches($sectionText, '(?m)^\| [a-z][a-z0-9_]* \| (BIGINT|INT|TINYINT|VARCHAR\(\d+\)|CHAR\(\d+\)|BINARY\(\d+\)|BOOLEAN|DATETIME\(6\)|DECIMAL\(12,2\)|TEXT|JSON) \|'))
        if ($dictionaryRows.Count -ne $tableFields.Count) { throw "Column count mismatch: $tableName" }
        foreach ($field in $tableFields) {
            $columnName = $field.id.Substring(('field_' + $tableName + '_').Length)
            $fieldMatch = [Regex]::Match($field.value, '^(.*?)  ([a-z][a-z0-9_]*) : (.*?)  (NN|\?)$')
            if (-not $fieldMatch.Success -or $fieldMatch.Groups[2].Value -ne $columnName) { throw "Invalid column cell: $($field.id)" }
            $typeName = $fieldMatch.Groups[3].Value
            $nullableText = if ($fieldMatch.Groups[4].Value -eq '?') { 'Yes' } else { 'No' }
            $keyText = $fieldMatch.Groups[1].Value
            $expectedRow = "| $columnName | $typeName | $nullableText | $keyText |"
            if (-not $sectionText.Contains($expectedRow)) { throw "Field mismatch: $tableName.$columnName" }
            if ([double]$field.mxGeometry.y + [double]$field.mxGeometry.height -gt [double]$entity.mxGeometry.height) { throw "Field outside table: $($field.id)" }
        }
    }
    foreach ($edge in $edges) {
        if (-not $edge.mxGeometry -or $edge.mxGeometry.relative -ne '1') { throw 'Invalid edge geometry' }
        $source = $byId[$edge.source]
        $target = $byId[$edge.target]
        $parentName = $source.parent.Substring('entity_'.Length)
        $childName = $target.parent.Substring('entity_'.Length)
        $columnName = $target.id.Substring(('field_' + $childName + '_').Length)
        $expectedRelation = "| $childName.$columnName | $parentName.id |"
        if (-not $documentText.Contains($expectedRelation)) { throw "Undocumented FK: $expectedRelation" }
        if (-not $source.id.EndsWith('_id') -or -not $target.value.Contains('FK')) { throw 'Invalid relationship endpoints' }
        $expectedStart = if ($target.value.EndsWith('?')) { 'ERzeroToOne' } else { 'ERmandOne' }
        if (-not $edge.style.Contains("startArrow=$expectedStart;")) { throw 'Parent optionality mismatch' }
        $rowPattern = '(?m)^' + [Regex]::Escape($expectedRelation) + ' ([^|]+) \| ([^|]+) \|'
        $relationMatch = [Regex]::Match($documentText, $rowPattern)
        $expectedEnd = if ($relationMatch.Groups[2].Value.Trim() -eq '0..1') { 'ERzeroToOne' } else { 'ERzeroToMany' }
        if (-not $edge.style.Contains("endArrow=$expectedEnd;")) { throw 'Child cardinality mismatch' }
    }
    # Tables are deliberately placed on separate grid cells with a routing gutter.
    for ($i = 0; $i -lt $entities.Count; $i++) {
        for ($j = $i + 1; $j -lt $entities.Count; $j++) {
            $a = $entities[$i].mxGeometry
            $b = $entities[$j].mxGeometry
            if ([double]$a.x -lt [double]$b.x + [double]$b.width -and [double]$b.x -lt [double]$a.x + [double]$a.width -and [double]$a.y -lt [double]$b.y + [double]$b.height -and [double]$b.y -lt [double]$a.y + [double]$a.height) { throw 'Overlapping table bounds' }
        }
    }
    if ($page.name -eq 'Master ERD') {
        if ($entities.Count -ne 26 -or $fields.Count -ne 246 -or $edges.Count -ne 45) { throw 'Incomplete master ERD' }
        $documentedRelationships = [Regex]::Matches($documentText, '(?m)^\| [a-z_]+\.[a-z_]+ \| [a-z_]+\.id \|').Count
        if ($documentedRelationships -ne $edges.Count) { throw 'Relationship coverage mismatch' }
    }
    Write-Output "$($page.name): $($entities.Count) tables, $($fields.Count) columns, $($edges.Count) foreign keys validated."
}
Write-Output 'XML, dictionary coverage, key/type/nullability labels, relationship cardinality and non-overlapping table bounds pass. Visual connector routing requires editor inspection.'
