package br.com.brightbee.meumod.item;

import br.com.brightbee.meumod.ModEntities;
import br.com.brightbee.meumod.entity.SanderoEntity;

import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.EntitySpawnReason;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.gameevent.GameEvent;
import net.minecraft.world.phys.HitResult;

/** Clique com o botão direito no chão para estacionar o Sandero, de frente para onde você olha. */
public class SanderoItem extends Item {
	public SanderoItem(Properties properties) {
		super(properties);
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		ItemStack stack = player.getItemInHand(hand);
		HitResult hit = getPlayerPOVHitResult(level, player, ClipContext.Fluid.NONE);
		if (hit.getType() != HitResult.Type.BLOCK) {
			return InteractionResult.PASS;
		}
		SanderoEntity carro = ModEntities.SANDERO.create(level, EntitySpawnReason.SPAWN_ITEM_USE);
		if (carro == null) {
			return InteractionResult.FAIL;
		}
		var ponto = hit.getLocation();
		carro.setPos(ponto.x, ponto.y, ponto.z);
		carro.xo = ponto.x;
		carro.yo = ponto.y;
		carro.zo = ponto.z;
		carro.setYRot(player.getYRot());
		if (!level.noCollision(carro, carro.getBoundingBox())) {
			return InteractionResult.FAIL;
		}
		if (level instanceof ServerLevel serverLevel) {
			EntityType.<SanderoEntity>createDefaultStackConfig(serverLevel, stack, player).apply(carro);
			level.addFreshEntity(carro);
			level.gameEvent(player, GameEvent.ENTITY_PLACE, ponto);
			stack.consume(1, player);
		}
		return InteractionResult.SUCCESS;
	}
}
