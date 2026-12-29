-- Çağırma hedefleri ve mevcut etkinlik kayıtları değişmez.
alter table public.game_announcements drop constraint announcement_event_valid,
  add constraint announcement_event_valid check (
    (event_kind='none' and event_multiplier=1 and cardinality(event_targets)=0)
    or (event_multiplier>1 and event_multiplier<=10 and round(event_multiplier,2)=event_multiplier and
      ((event_kind in ('shiny','gold') and event_multiplier=trunc(event_multiplier) and cardinality(event_targets)=0)
       or (event_kind='exp' and cardinality(event_targets)=0)
       or (event_kind in ('species','rarity','wild_species','wild_rarity') and cardinality(event_targets) between 1 and 50)))
  );

-- 0013 sürüm denetimini ve mevcut yetki/çakışma denetimlerini aynen tut.
do $migration$
declare
  body text := replace(pg_get_functiondef('public.rpc_admin_write_bulletin'::regproc),chr(13),'');
  original text := $old$or exists (select from unnest(p_targets) x where not exists (
      select from private.gacha_species s where case p_event_kind
        when 'species' then s.species_id=x when 'rarity' then s.rarity=x else false end))$old$;
begin
  if strpos(body,original)=0 then raise exception 'missing_target_validation'; end if;
  body := replace(body,original,$new$or (case p_event_kind
      -- WORLD_REGIONS gündüz ve gece normal karşılaşma tablolarının birleşimi.
      when 'wild_species' then not (p_targets <@ array[
        'absol','aegislash','aerodactyl','aggron','aipom','alakazam','alcremie','altaria','amaura',
        'amoonguss','annihilape','anorith','appletun','applin','arbok','arceus','archaludon','archen',
        'archeops','arctibax','ariados','armarouge','aromatisse','aron','arrokuda','azumarill','azurill',
        'baltoy','banette','barboach','basculegion','basculin','bastiodon','baxcalibur','beedrill','beheeyem',
        'beldum','bellsprout','bergmite','bewear','bibarel','bidoof','binacle','bisharp','blacephalon',
        'blaziken','blipbug','blitzle','boldore','bombirdier','bonsly','bounsweet','braixen','brambleghast',
        'bramblin','braviary','breloom','brionne','bronzong','bronzor','brutebonnet','bruxish','budew',
        'buizel','bulbasaur','buneary','bunnelby','burmy','cacnea','cacturne','camerupt','capsakid',
        'carbink','carkol','carvanha','cascoon','caterpie','celesteela','centiskorch','ceruledge','cetoddle',
        'chandelure','charizard','charmeleon','chatot','cherubi','chesnaught','chespin','chewtle','chikorita',
        'chimecho','chinchou','cinderace','clamperl','clauncher','claydol','clefable','clefairy','clodsire',
        'coalossal','cofagrigus','combee','combusken','comfey','conkeldurr','copperajah','corphish','corsola',
        'corviknight','corvisquire','cottonee','crabominable','cramorant','cranidos','crawdaunt','crobat','crocalor',
        'croconaw','cubchoo','cubone','cufant','cursola','cutiefly','cyclizar','dachsbun','darmanitan',
        'dartrix','decidueye','dedenne','deerling','deino','delibird','delphox','dewott','dewpider',
        'dhelmise','dialga','diggersby','diglett','dipplin','ditto','dodrio','doduo','donphan',
        'doublade','dracovish','dracozolt','dragalge','dragapult','dragonair','dragonite','drakloak','drampa',
        'drapion','dratini','drednaw','drifblim','drilbur','drizzile','druddigon','ducklett','dugtrio',
        'duraludon','durant','dusclops','dusknoir','duskull','dustox','dwebble','eevee','electrike',
        'elekid','emboar','emolga','empoleon','entei','escavalier','espathra','espeon','excadrill',
        'exeggcute','exeggutor','falinks','farfetchd','farigiraf','fearow','feebas','ferroseed','ferrothorn',
        'finizen','finneon','flaaffy','flamigo','flapple','flareon','fletchinder','fletchling','florges',
        'fluttermane','flygon','fomantis','foongus','forretress','fraxure','frigibax','frillish','froakie',
        'frogadier','froslass','gabite','gallade','garbodor','garchomp','gardevoir','gastly','gengar',
        'geodude','gholdengo','gible','girafarig','giratina','glameow','gligar','glimmet','glimmora',
        'gliscor','gloom','golbat','goldeen','golem','golett','golurk','goodra','gossifleur',
        'gothitelle','gothorita','gougingfire','gourgeist','grafaiai','granbull','grapploct','graveler','greninja',
        'grimmsnarl','grookey','growlithe','grubbin','grumpig','gurdurr','guzzlord','gyarados','hakamoo',
        'happiny','hariyama','hatterene','haunter','hawlucha','haxorus','heatmor','heatran','helioptile',
        'heracross','hippopotas','hitmonchan','hitmonlee','hitmontop','honchkrow','honedge','hoothoot','hoppip',
        'horsea','houndoom','houndour','houndstone','hydrapple','hydreigon','hypno','igglybuff','impidimp',
        'incineroar','indeedee','infernape','inkay','ironboulder','ironcrown','ironjugulis','ironleaves','irontreads',
        'ironvaliant','ivysaur','jellicent','jigglypuff','joltik','jumpluff','jynx','kabuto','kadabra',
        'kakuna','karrablast','kartana','kilowattrel','kingambit','kingdra','kirlia','klang','klawf',
        'kleavor','klefki','klink','klinklang','kommoo','krabby','kricketot','krookodile','kyogre',
        'lairon','lapras','larvesta','larvitar','lechonk','ledyba','lickitung','liepard','lileep',
        'lillipup','litleo','lokix','lombre','lotad','lucario','lugia','lunala','lunatone',
        'luvdisc','luxio','lycanroc','mabosstiff','machamp','machoke','magcargo','magikarp','magmar',
        'magmortar','magnemite','magneton','magnezone','malamar','mandibuzz','mantine','mantyke','mareanie',
        'mareep','marill','marowak','marshtomp','maschiff','masquerain','mawile','medicham','meowscarada',
        'meowstic','meowth','metagross','metang','metapod','mew','mewtwo','mightyena','mimikyu',
        'minccino','minior','minun','misdreavus','mismagius','monferno','morelull','morpeko','mothim',
        'mrmime','mrrime','mudbray','mudkip','muk','munchlax','murkrow','musharna','nacli',
        'naclstack','naganadel','natu','nickit','nidoking','nidoqueen','nincada','ninetales','ninjask',
        'noctowl','noibat','noivern','nosepass','numel','nuzleaf','nymble','obstagoon','oddish',
        'omanyte','onix','oranguru','orbeetle','oricorio','orthworm','oshawott','overqwil','pachirisu',
        'palkia','palossand','palpitoad','pangoro','panpour','pansage','paras','passimian','patrat',
        'pawmi','pawmo','pawmot','pawniard','pelipper','perrserker','petilil','phanpy','phantump',
        'pichu','pidgeot','pidgey','pidove','pignite','pikachu','pikipek','pincurchin','pineco',
        'piplup','plusle','poipole','poliwag','poliwrath','poltchageist','polteageist','ponyta','poochyena',
        'popplio','primarina','primeape','prinplup','probopass','psyduck','pumpkaboo','purrloin','pyroar',
        'pyukumuku','quagsire','quaquaval','quaxly','quaxwell','quilava','qwilfish','raboot','rabsca',
        'ragingbolt','rapidash','rattata','rayquaza','registeel','relicanth','rellor','remoraid','reshiram',
        'reuniclus','revavroom','rhyhorn','ribombee','roaringmoon','rockruff','roggenrola','rolycoly','rookidee',
        'roselia','roserade','rotom','rowlet','rufflet','runerigus','sableye','salamence','salazzle',
        'sandile','sandshrew','sandslash','sandygast','sawk','scatterbug','scizor','scolipede','scovillain',
        'scrafty','scraggy','screamtail','scyther','seedot','seel','sentret','seviper','sewaddle',
        'sharpedo','shaymin','shedinja','shelgon','shellder','shellos','shelmet','shieldon','shiftry',
        'shiinotic','shinx','shroodle','shroomish','shuckle','sigilyph','silcoon','silicobra','simisear',
        'sinistcha','sirfetchd','sizzlipede','skarmory','skeledirge','skiddo','skitty','skorupi','skrelp',
        'skuntank','skwovet','slakoth','sliggoo','slowbro','slowking','slowpoke','slugma','slurpuff',
        'smeargle','smoliv','smoochum','sneasel','sneasler','snivy','snom','snorunt','snover',
        'sobble','solrock','spearow','spewpa','spheal','spinarak','spinda','spiritomb','sprigatito',
        'squawkabilly','squirtle','stakataka','staraptor','starly','starmie','staryu','steelix','stonjourner',
        'stufful','stunfisk','stunky','sudowoodo','suicune','sunkern','surskit','swablu','swalot',
        'swanna','swellow','swinub','swoobat','sylveon','tadbulb','taillow','talonflame','tandemaus',
        'tarountula','tatsugiri','teddiursa','tentacool','tentacruel','terrakion','thievul','throh','tinkatink',
        'tinkaton','tinkatuff','tirtouga','toedscool','togedemaru','togekiss','togetic','torkoal','torracat',
        'totodile','toucannon','toxapex','toxel','toxicroak','toxtricity','trapinch','treecko','trevenant',
        'tropius','turtonator','turtwig','tympole','tynamo','typhlosion','tyranitar','tyrantrum','tyrunt',
        'umbreon','unfezant','vanillite','varoom','veluza','venipede','venomoth','venonat','venusaur',
        'vespiquen','victreebel','vileplume','virizion','vivillon','volcarona','voltorb','vullaby','vulpix',
        'wailmer','walkingwake','wartortle','wattrel','weavile','weedle','weepinbell','weezing','whimsicott',
        'whismur','wigglytuff','wiglett','wimpod','wingull','wishiwashi','wobbuffet','woobat','wooloo',
        'wooper','wurmple','wyrdeer','xatu','yamper','yanma','yanmega','yungoos','zacian',
        'zigzagoon','zoroark','zorua','zubat','zweilous'
      ]::text[])
      when 'wild_rarity' then not (p_targets <@ array['Common','Uncommon','Rare','Epic','Legendary'])
      else exists (select from unnest(p_targets) x where not exists (
        select from private.gacha_species s where case p_event_kind
          when 'species' then s.species_id=x when 'rarity' then s.rarity=x else false end))
    end)$new$);
  execute body;
end;
$migration$;
