package br.com.brightbee.meumod;

import br.com.brightbee.meumod.entity.SanderoEntity;

import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;

public final class ModEntities {
	public static final ResourceKey<EntityType<?>> SANDERO_KEY = ResourceKey.create(Registries.ENTITY_TYPE, MeuMod.id("sandero"));

	/** Caixa de colisão de 2,2 x 1,45 blocos (o carro desenhado tem 4 blocos de comprimento). */
	public static final EntityType<SanderoEntity> SANDERO = Registry.register(BuiltInRegistries.ENTITY_TYPE, SANDERO_KEY,
			EntityType.Builder.<SanderoEntity>of(SanderoEntity::new, MobCategory.MISC)
					.noLootTable()
					.sized(2.2F, 1.45F)
					.eyeHeight(1.2F)
					.clientTrackingRange(10)
					.build(SANDERO_KEY));

	private ModEntities() {
	}

	static void init() {
		// Carrega a classe, o que executa os registros acima
	}
}
