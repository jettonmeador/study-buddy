// The one reading the tutor is allowed to use, in two versions:
//   PARAGRAPHS: the standard reading (grade 8).
//   EASY_PARAGRAPHS: an easier version with the same facts and the same
//   paragraph numbers, for the page's "Easier reading" switch.
// index.html shows the same text. tests/reading-sync.test.mjs fails if the
// copies drift apart, and tests/easy-reading.test.mjs checks that each easier
// paragraph keeps every key fact. Facts are checked against SOURCES.md.

export const READING_TITLE = 'The Dust Bowl: when the sky turned black';

export const PARAGRAPHS = [
  // 1
  'In the early 1900s, thousands of families moved to the southern Great Plains, a flat, dry region that includes parts of Oklahoma, Texas, Kansas, Colorado and New Mexico. Laws like the Homestead Act offered them land if they would live on it and farm it. For thousands of years, thick prairie grass had covered this land. Its deep, tangled roots held the soil in place and trapped moisture, even through dry years and strong winds.',
  // 2
  'During World War I, Europe needed food, and the price of wheat rose. Farmers on the Plains wanted to grow as much wheat as they could. New gasoline tractors let one farmer plow far more land than a horse team could. Through the 1910s and 1920s, millions of acres of grassland were plowed up and planted with wheat. Historians call this the Great Plow-Up. When wheat prices fell in the late 1920s, many farmers plowed even more land to try to earn the same amount of money.',
  // 3
  'Then, in 1931, a long drought began. With little rain, the wheat died and the bare soil dried into fine dust. The strong Plains winds lifted the loose topsoil into the air and carried it away. Huge, dark dust storms, called black blizzards, rolled across the land. Families stuffed wet rags around doors and windows, but dust still covered their food and beds. Animals choked in the fields, and many people became sick with a lung illness called dust pneumonia.',
  // 4
  'The worst storm came on April 14, 1935, a day remembered as Black Sunday. A giant wall of dust swept across the Plains and turned the afternoon as dark as night. In some places, people caught outside could not see their own hands in front of their faces. The next day, a news reporter used the words "dust bowl" to describe the region, and the name stuck. The dust did not stay on the Plains. A storm in May 1934 had already carried dust as far east as Chicago, Washington, D.C., and New York City.',
  // 5
  'Many families lost their farms because they could not grow crops or pay their bills. During the 1930s, up to 2.5 million people moved out of the Plains states. Many headed west to California, hoping to find work picking fruit and cotton. There, they were often called "Okies," even if they did not come from Oklahoma, and they were not always welcome. Jobs were hard to find, and many migrants lived in crowded camps. Still, most Plains families stayed and tried to hold on to their land.',
  // 6
  'The federal government stepped in to help. In 1935, Congress created the Soil Conservation Service, led by scientist Hugh Hammond Bennett. It taught farmers to protect the soil by plowing along the curves of the land, called contour plowing, and by rotating crops. The government also paid many farmers to use these methods. A government program planted more than 100 million trees in long rows called shelterbelts to slow the wind. When steady rain finally returned in the fall of 1939, the land began to heal. The Dust Bowl taught Americans that the way people use the land can turn a natural drought into a disaster.'
];

export const EASY_PARAGRAPHS = [
  // 1
  'In the early 1900s, thousands of families moved to the southern Great Plains. This flat, dry region includes parts of Oklahoma, Texas, Kansas, Colorado and New Mexico. Laws like the Homestead Act gave people land if they lived on it and farmed it. For thousands of years, thick prairie grass had grown there. Its deep roots held the soil in place. The roots also kept water, or moisture, in the ground, even in dry and windy years.',
  // 2
  'During World War I, Europe needed food. So the price of wheat went up. Farmers on the Plains wanted to grow as much wheat as they could. New gasoline tractors let one farmer plow much more land than horses could. In the 1910s and 1920s, farmers plowed up millions of acres of grassland to plant wheat. Historians call this the Great Plow-Up. In the late 1920s, wheat prices fell. Then many farmers plowed even more land to earn the same amount of money.',
  // 3
  'Then, in 1931, a long drought began. There was very little rain. The wheat died, and the bare soil dried into fine dust. Strong winds picked up the loose topsoil and blew it away. Huge, dark dust storms rolled across the land. People called them black blizzards. Families put wet rags around doors and windows. But dust still got on their food and beds. Animals choked in the fields. Many people got a lung sickness called dust pneumonia.',
  // 4
  'The worst storm came on April 14, 1935. People remember it as Black Sunday. A giant wall of dust swept across the Plains. It made the afternoon as dark as night. In some places, people outside could not see their own hands in front of their faces. The next day, a news reporter called the region the "dust bowl." The name stuck. The dust did not stay on the Plains, either. A storm in May 1934 had already carried dust as far east as Chicago, Washington, D.C., and New York City.',
  // 5
  'Many families lost their farms. They could not grow crops or pay their bills. During the 1930s, up to 2.5 million people moved out of the Plains states. Many went west to California. They hoped to find work picking fruit and cotton. People there often called them "Okies," even if they were not from Oklahoma. They were not always welcome. Jobs were hard to find, and many migrants lived in crowded camps. Still, most Plains families stayed and tried to keep their land.',
  // 6
  'The federal government stepped in to help. In 1935, Congress created the Soil Conservation Service. A scientist named Hugh Hammond Bennett led it. It taught farmers ways to protect the soil. One way was contour plowing, which means plowing along the curves of the land. Another way was rotating crops. The government also paid many farmers to use these methods. A government program planted more than 100 million trees in long rows called shelterbelts. The trees slowed the wind. In the fall of 1939, steady rain finally came back, and the land began to heal. The Dust Bowl taught Americans a lesson. The way people use the land can turn a natural drought into a disaster.'
];

// Key facts each paragraph must keep in both versions. The easy-reading test
// checks every one against both texts.
export const KEY_FACTS = [
  [/early 1900s/, /thousands of families/, /southern Great Plains/, /Oklahoma, Texas, Kansas, Colorado and New Mexico/, /Homestead Act/, /thousands of years/, /prairie grass/, /roots held the soil/, /moisture/],
  [/World War I/, /Europe needed food/, /price of wheat (rose|went up)/, /gasoline tractors/, /1910s and 1920s/, /millions of acres/, /Great Plow-Up/, /late 1920s/, /plowed even more land/],
  [/1931/, /drought/, /fine dust/, /topsoil/, /black blizzards/, /wet rags/, /Animals choked/, /dust pneumonia/],
  [/April 14, 1935/, /Black Sunday/, /wall of dust/, /as dark as night/, /In some places/, /own hands/, /next day/, /reporter/, /dust bowl/, /May 1934/, /Chicago, Washington, D\.C\., and New York City/],
  [/lost their farms/, /crops or pay their bills/, /1930s/, /up to 2\.5 million/, /California/, /fruit and cotton/, /Okies/, /Oklahoma/, /crowded camps/, /most Plains families stayed/],
  [/federal government/, /1935/, /Soil Conservation Service/, /Hugh Hammond Bennett/, /contour plowing/, /curves of the land/, /rotating crops/, /paid many farmers/, /more than 100 million trees/, /shelterbelts/, /fall of 1939/, /natural drought into a disaster/]
];
