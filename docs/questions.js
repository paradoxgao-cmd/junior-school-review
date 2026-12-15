const QUESTIONS = [
{id:'demo-001',grade:7,subject:'数学',topic:'有理数运算',question:'(-7)+12 的结果是？',options:['-19','-5','5','19'],answer:2,explanation:'异号两数相加，取绝对值较大数的符号，并用较大的绝对值减去较小的绝对值：12−7=5。'},
{id:'demo-002',grade:7,subject:'数学',topic:'一元一次方程',question:'解方程 3x−5=10。',options:['x=3','x=5','x=10','x=15'],answer:1,explanation:'移项得 3x=15，两边除以3，得到 x=5。'},
{id:'demo-003',grade:8,subject:'数学',topic:'勾股定理',question:'直角三角形两条直角边长为 6 和 8，斜边长为？',options:['7','10','14','100'],answer:1,explanation:'斜边平方等于两直角边平方和，即 36+64=100，因此斜边长为10。'},
{id:'demo-004',grade:8,subject:'物理',topic:'速度',question:'物体匀速运动，4秒走了20米，其速度为？',options:['4 m/s','5 m/s','16 m/s','80 m/s'],answer:1,explanation:'速度 v=s/t=20/4=5 m/s。'},
{id:'demo-005',grade:9,subject:'数学',topic:'二次方程',question:'方程 x²−9=0 的全部实数解是？',options:['仅 x=3','仅 x=−3','x=±3','x=±9'],answer:2,explanation:'x²=9，因此 x=3 或 x=−3。'},
{id:'demo-006',grade:9,subject:'化学',topic:'化学变化',question:'下列变化中，属于化学变化的是？',options:['冰熔化','水蒸发','铁生锈','玻璃破碎'],answer:2,explanation:'铁生锈有新物质生成；其余选项仅改变物质状态或形状。'},
{id:'demo-007',grade:7,subject:'英语',topic:'一般现在时',question:'She ___ to school every day.',options:['go','goes','going','gone'],answer:1,explanation:'一般现在时中，主语 She 为第三人称单数，谓语 go 变为 goes。'}
];